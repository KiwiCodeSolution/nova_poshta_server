import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Gallerey } from './schemas/gallerey.schema';
import { CreateGallereyDto } from './dto/createGallerey.dto';
import { UpdateGallereyDto } from './dto/updateGallerey.dto';
import { LoggerService } from 'src/utils/logging/logger.service';
import { slugify } from 'transliteration';
import { ImageService } from './image.service';
import { ConfigService } from './config';
import { CardsPage, findCardsPage } from '../news/cards-page';

// Скільки зображень, вставлених у текст base64 чи чужою адресою, обробляємо за один запис
const MAX_INLINE_IMAGES = 20;

@Injectable()
export class GallereyService {
  constructor(
    @InjectModel(Gallerey.name) private gallereyModel: Model<Gallerey>,
    private readonly loggerService: LoggerService,
    private readonly imageService: ImageService,
    private readonly configService: ConfigService,
  ) {}
  // Зображення з редактора: файл → WebP → адреса для вставки в текст (формат відповіді TinyMCE)
  async uploadImage(file: Buffer): Promise<{ location: string }> {
    const saved = await this.imageService.saveUpload(file);
    return { location: `${this.configService.baseUrl}${saved.url}` };
  }

  async uploadPreviewImage(previewImage: string) {
    const previewImageObj =
      await this.imageService.savePreviewImage(previewImage);
    return {
      message: 'Зображення попереднього перегляду успішно завантажено',
      url: previewImageObj.url,
    };
  }

  async findById(id: string): Promise<Gallerey> {
    const gallerey = await this.gallereyModel.findById(id).exec();
    if (!gallerey) {
      throw new NotFoundException(`Новина з ID ${id} не знайдена`);
    }
    return gallerey;
  }

  private addBaseUrlToImages(gallerey: Gallerey): Gallerey {
    const baseUrl = this.configService.baseUrl;

    if (Array.isArray(gallerey.images)) {
      gallerey.images = gallerey.images.map((image) => `${baseUrl}${image}`);
    } else {
      gallerey.images = [];
    }

    if (gallerey.content) {
      gallerey.content = gallerey.content.replace(
        /src="\/uploads_gallerey\/([^"]+)"/g,
        `src="${baseUrl}/uploads_gallerey/$1"`,
      );
    }

    return gallerey;
  }

  private extractTextFromParagraphs(content: string): string {
    const paragraphRegex = /<p[^>]*>(.*?)<\/p>/g;
    let match: RegExpExecArray | null;
    let paragraphText = '';

    while ((match = paragraphRegex.exec(content)) !== null) {
      paragraphText += match[1];
    }

    paragraphText = paragraphText.replace(/<\/?[^>]+(>|$)/g, '');
    paragraphText = paragraphText.replace(/&[^;]+;/g, '');
    paragraphText = paragraphText.replace(/[\u{1F600}-\u{1F6FF}]/gu, '');
    let preview = paragraphText.trim().substring(0, 100);
    preview += '...';

    return preview;
  }

  async create(createGallereyDto: CreateGallereyDto): Promise<Gallerey> {
    const slug = this.generateSlug(createGallereyDto.title);
    const existingGallerey = await this.gallereyModel.findOne({ slug });
    if (existingGallerey) {
      throw new ConflictException(`Новина з ярликом "${slug}" вже існує`);
    }

    let { content } = createGallereyDto;

    const imageRegex = /<img.*?src="([^"]+)".*?>/g;
    const timeRegex = /<time datetime="([^"]+)">/;
    let match: any[];
    const imagePromises = [];

    // Картинки, завантажені з редактора окремо (POST upload-image), вже наші: лишаємо як є.
    // Обробляємо лише вставлені в текст base64 і чужі адреси (старий шлях), їх кількість обмежена.
    content = content
      .split(`${this.configService.baseUrl}/uploads_gallerey/`)
      .join('/uploads_gallerey/');

    while ((match = imageRegex.exec(content)) !== null) {
      const imageUrl = match[1];
      if (imageUrl.startsWith('/uploads_gallerey/')) continue;
      if (imagePromises.length >= MAX_INLINE_IMAGES) {
        throw new BadRequestException(
          `Забагато зображень у тексті (понад ${MAX_INLINE_IMAGES}): додавайте їх через редактор`,
        );
      }

      if (imageUrl.startsWith('data:image/')) {
        imagePromises.push(this.imageService.saveBase64Image(imageUrl));
      } else {
        imagePromises.push(this.imageService.downloadImage(imageUrl));
      }
    }

    const savedImageObjects = await Promise.all(imagePromises);

    savedImageObjects.forEach((imageObj) => {
      const escapedUrl = imageObj.originalUrl.replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&',
      );
      content = content.replace(new RegExp(escapedUrl, 'g'), imageObj.url);
    });

    createGallereyDto.content = content;
    createGallereyDto.images = savedImageObjects.map((image) => image.url);

    const timeMatch = content.match(timeRegex);
    const datetime = timeMatch ? new Date(timeMatch[1]) : null;

    const previewText = this.extractTextFromParagraphs(content);

    const firstImageMatch = content.match(/<img.*?src="([^"]+)".*?>/);
    const previewImg = firstImageMatch
      ? firstImageMatch[1]
      : `src="/preview/qwerty.jpeg"`;

    const gallerey = new this.gallereyModel({
      ...createGallereyDto,
      slug,
      previewText,
      datetime,
      previewImg,
    });

    return gallerey.save();
  }

  async findAll(): Promise<Gallerey[]> {
    const gallereyArray = await this.gallereyModel.find().exec();
    return gallereyArray.map((gallerey) => this.addBaseUrlToImages(gallerey));
  }

  // Опубліковані фотозвіти, одна сторінка, лише поля картки (без повного тексту).
  findPage(page = 1, limit = 9, section?: string): Promise<CardsPage> {
    return findCardsPage(
      this.gallereyModel,
      this.configService.baseUrl,
      page,
      limit,
      section,
    );
  }

  async findBySlug(slug: string): Promise<Gallerey> {
    const gallerey = await this.gallereyModel.findOne({ slug }).exec();
    if (!gallerey) throw new NotFoundException('Gallerey not found');
    return this.addBaseUrlToImages(gallerey);
  }

  async update(
    slug: string,
    updateGallereyDto: UpdateGallereyDto,
  ): Promise<Gallerey> {
    const updatedGallerey = await this.gallereyModel
      .findOneAndUpdate({ slug }, updateGallereyDto, { new: true })
      .exec();
    if (!updatedGallerey) throw new NotFoundException('Gallerey not found');
    return updatedGallerey;
  }

  async delete(slug: string, userId: string): Promise<void> {
    const gallerey = await this.gallereyModel.findOneAndDelete({ slug }).exec();
    if (gallerey) {
      await this.loggerService.logDeletion(gallerey.title, userId);
      console.log('Новина успішно видалена та залогована.');
      await this.imageService.removeUnused(
        this.configService.baseUrl,
        gallerey,
        async (pattern) =>
          !!(await this.gallereyModel.exists({
            $or: [
              { content: pattern },
              { previewImg: pattern },
              { images: pattern },
            ],
          })),
      );
    } else {
      throw new NotFoundException('Gallerey not found');
    }
  }

  private generateSlug(title: string): string {
    return slugify(title, { lowercase: true })
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async incrementViews(slug: string): Promise<void> {
    const result = await this.gallereyModel
      .findOneAndUpdate({ slug }, { $inc: { views: 1 } }, { new: true })
      .exec();

    if (!result) {
      throw new NotFoundException('Новини не знайдено');
    }
  }
}
