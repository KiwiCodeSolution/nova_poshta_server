import {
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
import { sanitizeContent } from '../utils/sanitize-content';
import { slugify } from 'transliteration';
import { ImageService } from './image.service';
import { ConfigService } from './config';
import { CardsPage, findCardsPage } from '../news/cards-page';
import { firstImageSrc } from '../news/news-card';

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
    // як і на сайті: адреси картинок абсолютні, інакше редактор (інший хост) їх не покаже;
    // при збереженні prepareContent знову робить їх відносними
    return this.addBaseUrlToImages(gallerey);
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

    const timeRegex = /<time datetime="([^"]+)">/;
    // Картинки з редактора вже наші; вставлені base64 і чужі адреси (старий шлях)
    // зберігаємо як файли, їх кількість обмежена.
    const prepared = await this.imageService.prepareContent(
      createGallereyDto.content,
      this.configService.baseUrl,
    );
    // після prepareContent: base64 уже став файлами, тож чистимо легкий текст
    const content = sanitizeContent(prepared.content);

    createGallereyDto.content = content;
    createGallereyDto.images = prepared.images;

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

  // Публічно віддаємо лише опубліковане; чернетки й архів — через findPreview (адмін).
  async findBySlug(slug: string): Promise<Gallerey> {
    const gallerey = await this.gallereyModel
      .findOne({ slug, status: 'published' })
      .exec();
    if (!gallerey) throw new NotFoundException('Gallerey not found');
    return this.addBaseUrlToImages(gallerey);
  }

  // Для перегляду з адмінки: будь-який статус. Лише за AuthGuard.
  async findPreview(slug: string): Promise<Gallerey> {
    const gallerey = await this.gallereyModel.findOne({ slug }).exec();
    if (!gallerey) throw new NotFoundException('Gallerey not found');
    return this.addBaseUrlToImages(gallerey);
  }

  async update(
    slug: string,
    updateGallereyDto: UpdateGallereyDto,
  ): Promise<Gallerey> {
    const changes: Record<string, unknown> = { ...updateGallereyDto };

    if (updateGallereyDto.content) {
      // base64 з редактора стає файлом; старі адреси в тексті не чіпаємо
      const prepared = await this.imageService.prepareContent(
        updateGallereyDto.content,
        this.configService.baseUrl,
        { base64Only: true },
      );
      const content = sanitizeContent(prepared.content);
      changes.content = content;
      changes.previewText = this.extractTextFromParagraphs(content);
      // обкладинка слідує за першою нашою картинкою тексту, як і при створенні
      const first = firstImageSrc(content);
      if (first?.startsWith('/uploads_gallerey/')) changes.previewImg = first;
    }

    const updatedGallerey = await this.gallereyModel
      .findOneAndUpdate({ slug }, changes, { new: true })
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
      .findOneAndUpdate(
        { slug, status: 'published' },
        { $inc: { views: 1 } },
        { new: true },
      )
      .exec();

    if (!result) {
      throw new NotFoundException('Новини не знайдено');
    }
  }
}
