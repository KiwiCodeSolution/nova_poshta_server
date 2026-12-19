import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Ppo } from 'src/ppo/schemas/ppo.schema';
import { LoggerService } from 'src/utils/logging/logger.service';
import { slugify } from 'transliteration';
import { Gallerey } from '../gallerey/schemas/gallerey.schema';
import { sanitizeContent } from '../utils/sanitize-content';
import { escapeHtml } from '../mailer/escape-html';
import { MailerService } from '../mailer/mailer.service';
import { PpoService } from '../ppo/ppo.service';
import { Subscription } from '../subscriptions/schemas/subscription.schema';
import { subscriptionLink } from '../subscriptions/subscription-links';
import { ConfigService } from './config';
import { CreateNewsDto } from './dto/createNews.dto';
import { UpdateNewsDto } from './dto/updateNews.dto';
import { ImageService } from './image.service';
import { CardsPage, findCardsPage } from './cards-page';
import { firstImageSrc } from './news-card';
import { News } from './schemas/news.schema';

// Верхня межа результатів одного пошуку з кожної колекції
const SEARCH_LIMIT = 100;
// Один sitemap — до 50 000 адрес (ліміт протоколу)
const SITEMAP_LIMIT = 50000;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Injectable()
export class NewsService {
  private readonly logger = new Logger(NewsService.name);

  constructor(
    @InjectModel(News.name) private newsModel: Model<News>,
    @InjectModel(Ppo.name) private ppoModel: Model<Ppo>,
    @InjectModel(Gallerey.name) private galleryModel: Model<Gallerey>,
    @InjectModel(Subscription.name)
    private subscriptionModel: Model<Subscription>,
    private readonly mailerService: MailerService,
    private readonly loggerService: LoggerService,
    private readonly imageService: ImageService,
    private readonly configService: ConfigService,
    private readonly ppoService: PpoService,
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

  async findById(id: string): Promise<News> {
    const news = await this.newsModel.findById(id).exec();
    if (!news) {
      throw new NotFoundException(`Новина з ID ${id} не знайдена`);
    }
    // як і на сайті: адреси картинок абсолютні, інакше редактор (інший хост) їх не покаже;
    // при збереженні prepareContent знову робить їх відносними
    return this.addBaseUrlToImages(news);
  }

  private addBaseUrlToImages(news: News): News {
    const baseUrl = this.configService.baseUrl;

    if (Array.isArray(news.images)) {
      news.images = news.images.map((image) => `${baseUrl}${image}`);
    } else {
      news.images = [];
    }

    if (news.content) {
      news.content = news.content.replace(
        /src="\/uploads\/([^"]+)"/g,
        `src="${baseUrl}/uploads/$1"`,
      );
    }

    return news;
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

  async create(createNewsDto: CreateNewsDto): Promise<News> {
    const slug = this.generateSlug(createNewsDto.title);
    // const baseUrl = this.configService.baseUrl;

    const existingNews = await this.newsModel.findOne({ slug });
    if (existingNews) {
      throw new ConflictException(`Новина з ярликом "${slug}" вже існує`);
    }

    const timeRegex = /<time datetime="([^"]+)">/;
    // Картинки з редактора вже наші; вставлені base64 і чужі адреси (старий шлях)
    // зберігаємо як файли, їх кількість обмежена.
    const prepared = await this.imageService.prepareContent(
      createNewsDto.content,
      this.configService.baseUrl,
    );
    // після prepareContent: base64 уже став файлами, тож чистимо легкий текст
    const content = sanitizeContent(prepared.content);

    createNewsDto.content = content;
    createNewsDto.images = prepared.images;
    const timeMatch = content.match(timeRegex);
    const datetime = timeMatch ? new Date(timeMatch[1]) : null;
    const previewText = this.extractTextFromParagraphs(content);

    const firstImageMatch = content.match(/<img.*?src="([^"]+)".*?>/);
    const previewImg = firstImageMatch
      ? firstImageMatch[1]
      : `src="/preview/qwerty.jpeg"`;

    const news = new this.newsModel({
      ...createNewsDto,
      slug,
      previewText,
      datetime,
      previewImg,
    });

    const savedNews = await news.save();

    this.queueNewsletter(savedNews);

    return savedNews;
  }

  // У фоні: адмінка не чекає, поки відправляться всі листи
  private queueNewsletter(news: News): void {
    if (news.status !== 'published') return;
    this.sendNewsletterOnce(news).catch((error) =>
      this.logger.error(`Помилка розсилки новини: ${error.message}`),
    );
  }

  private async sendNewsletterOnce(news: News): Promise<void> {
    // атомарна позначка: лист про новину йде лише раз
    const { modifiedCount } = await this.newsModel.updateOne(
      { _id: news._id, newsletterSentAt: { $type: 'null' } },
      { newsletterSentAt: new Date() },
    );
    if (!modifiedCount) return;

    const subscribers = await this.subscriptionModel
      .find({ subscribed: true })
      .select('email')
      .lean();
    const newsLink = `https://profspilka.org/uk/novyny/${news.slug}`;

    let failed = 0;
    // по черзі, а не всі разом — щоб не впертися в ліміти поштового сервера
    for (const { email } of subscribers) {
      try {
        await this.sendNewsLetterTo(email, news.title, newsLink);
      } catch {
        failed++;
      }
    }
    this.logger.log(
      `Розсилка новини: листів ${subscribers.length}, не надіслано ${failed}`,
    );
  }

  private async sendNewsLetterTo(
    email: string,
    title: string,
    newsLink: string,
  ): Promise<void> {
    const unsubscribeLink = escapeHtml(subscriptionLink('unsubscribe', email));

    return this.mailerService.sendMail(
      email,
      `Нова публікація: ${title}`,
      `Деталі публікації доступні за посиланням: ${newsLink}`,
      `
      <div style="max-width: 600px; margin: 0 auto; padding: 24px; background: #ffffff; border-radius: 12px; border: 1px solid #e5e7eb; font-family: 'Segoe UI', Arial, sans-serif; color: #111827;">

        <div style="text-align:center; margin-bottom: 24px;">
          <h1 style="font-size: 26px; margin: 0; color: #ED1C24; font-weight: 700;">Нове оновлення на сайті</h1>
        </div>

        <p style="font-size: 17px; line-height: 1.6; margin-bottom: 10px;">
          На <b>profspilka.org</b> є нова публікація:
        </p>

        <div style="background: #f9fafb; padding: 16px 20px; border-radius: 10px; border-left: 4px solid #ED1C24; margin: 20px 0;">
          <h2 style="font-size: 20px; margin: 0; font-weight: 600;">${escapeHtml(title)}</h2>
        </div>

        <p style="font-size: 16px; line-height: 1.5;">
          Натисніть кнопку, щоб переглянути деталі:
        </p>

        <div style="text-align:center; margin: 28px 0;">
          <a href="${newsLink}" style="display: inline-block; padding: 14px 26px; background-color: #ED1C24; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: 600;">
            Читати
          </a>
        </div>

        <p style="font-size: 14px; color: #6b7280; line-height: 1.5;">
          Якщо кнопка не працює, відкрийте посилання вручну:
          <br />
          <a href="${newsLink}" style="color: #ED1C24; word-break: break-all;">${newsLink}</a>
        </p>



        <hr style="border:none; border-top:1px solid #e5e7eb; margin: 28px 0;" />

        <p style="text-align:center; font-size: 12px; color: #9ca3af; margin-top: 0;">
          Ви отримали цей лист, бо підписані на оновлення сайту profspilka.org.
          <br />
          Якщо це помилка — просто ігноруйте.
             <br />
          Щоб відписатися, натисніть кнопку нижче:
        </p>

                <!-- Кнопка відписки -->
        <div style="text-align:center; margin: 10px 0 8px;">
          <a href="${unsubscribeLink}" style="display:inline-block; padding: 8px 20px; background:#6b7280; color:#fff !important; text-decoration:none; border-radius:6px; font-size:14px;">
            Відписатися
          </a>
        </div>

      </div>
      `,
    );
  }

  async searchNews(searchParams: any): Promise<any[]> {
    // Тіло запиту — довільний JSON: беремо лише рядки (інакше { $ne: … } потрапить
    // у фільтр) і екрануємо regex.
    const asText = (v: unknown, max: number): string =>
      typeof v === 'string' ? v.slice(0, max) : '';
    const query = asText(searchParams?.query, 100).trim();
    const date = asText(searchParams?.date, 40);
    const topic = asText(searchParams?.topic, 100);
    const rx = { $regex: escapeRegex(query), $options: 'i' };
    const logger = new Logger('NewsService');
    // лише опубліковане: чернетки й архів у пошук не потрапляють
    const newsFilters: any = { status: 'published' };
    const ppoFilters: any = { is_active: { $ne: false } };
    const galleryFilters: any = { status: 'published' };

    if (query) {
      newsFilters.$or = [{ title: rx }, { content: rx }, { sections: rx }];
    }
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      newsFilters.createdAt = { $gte: startDate, $lte: endDate };
    }
    if (topic) {
      newsFilters.sections = { $in: [topic] };
    }

    if (query) {
      ppoFilters.$or = [
        { region: rx },
        { region_name: rx },
        { director: rx },
        { position: rx },
        { email: rx },
        { phone: rx },
        { admission_address: rx },
        { application_address: rx },
        { link_news: rx },
        { link: rx },
        { committee: rx },
      ];
    }

    if (query) {
      galleryFilters.$or = [
        { title: rx },
        { content: rx },
        { sections: rx },
        { author: rx },
      ];
    }
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      galleryFilters.datetime = { $gte: startDate, $lte: endDate };
    }
    if (topic) {
      galleryFilters.sections = { $in: [topic] };
    }

    try {
      // Поиск в коллекциях
      const [newsResults, ppoResults, galleryResults] = await Promise.all([
        this.newsModel.find(newsFilters).limit(SEARCH_LIMIT).exec(),
        this.ppoModel.find(ppoFilters).limit(SEARCH_LIMIT).exec(),
        this.galleryModel.find(galleryFilters).limit(SEARCH_LIMIT).exec(),
      ]);

      logger.log(`Found News results: ${newsResults.length}`);
      logger.log(`Found PPO results: ${ppoResults.length}`);
      logger.log(`Found Gallery results: ${galleryResults.length}`);

      // Возврат объединённых результатов
      return [...newsResults, ...ppoResults, ...galleryResults];
    } catch (error) {
      logger.error(`Error during search: ${error.message}`);
      throw error;
    }
  }

  async findWithFilters(filters: any): Promise<any[]> {
    console.log('Applied Filters:', filters);
    const results = await this.ppoModel.find(filters).exec();
    return results;
  }

  async findAll(): Promise<News[]> {
    const newsArray = await this.newsModel.find().exec();
    return newsArray.map((news) => this.addBaseUrlToImages(news));
  }

  // Опубліковані новини, одна сторінка, лише поля картки (без повного тексту).
  findPage(page = 1, limit = 9, section?: string): Promise<CardsPage> {
    return findCardsPage(
      this.newsModel,
      this.configService.baseUrl,
      page,
      limit,
      section,
    );
  }

  // Для sitemap: адреса й дата всіх опублікованих новин.
  async findSitemap(): Promise<{ slug: string; publishDate: Date | null }[]> {
    return this.newsModel
      .find({ status: 'published' })
      .select('slug publishDate -_id')
      .sort({ publishDate: -1 })
      .limit(SITEMAP_LIMIT)
      .lean();
  }

  // Публічно віддаємо лише опубліковане; чернетки й архів — через findPreview (адмін).
  async findBySlug(slug: string): Promise<News> {
    const news = await this.newsModel
      .findOne({ slug, status: 'published' })
      .exec();
    if (!news) throw new NotFoundException('News not found');
    return this.addBaseUrlToImages(news);
  }

  // Для перегляду з адмінки: будь-який статус. Лише за AuthGuard.
  async findPreview(slug: string): Promise<News> {
    const news = await this.newsModel.findOne({ slug }).exec();
    if (!news) throw new NotFoundException('News not found');
    return this.addBaseUrlToImages(news);
  }

  // async update(slug: string, updateNewsDto: UpdateNewsDto): Promise<News> {
  //     const updatedNews = await this.newsModel
  //         .findOneAndUpdate({ slug }, updateNewsDto, { new: true })
  //         .exec();
  //     if (!updatedNews) throw new NotFoundException('News not found');
  //     return updatedNews;
  // }
  async update(slug: string, updateNewsDto: UpdateNewsDto): Promise<News> {
    const changes: Record<string, unknown> = { ...updateNewsDto };

    if (updateNewsDto.content) {
      // base64 з редактора стає файлом; старі адреси в тексті не чіпаємо
      const prepared = await this.imageService.prepareContent(
        updateNewsDto.content,
        this.configService.baseUrl,
        { base64Only: true },
      );
      const content = sanitizeContent(prepared.content);
      changes.content = content;
      changes.previewText = this.extractTextFromParagraphs(content);
      // обкладинка слідує за першою нашою картинкою тексту, як і при створенні
      const first = firstImageSrc(content);
      if (first?.startsWith('/uploads/')) changes.previewImg = first;
    }

    const updatedNews = await this.newsModel
      .findOneAndUpdate({ slug }, changes, { new: true })
      .exec();

    if (!updatedNews) {
      throw new NotFoundException('News not found');
    }

    this.queueNewsletter(updatedNews);

    return updatedNews;
  }

  async delete(slug: string, userId: string): Promise<void> {
    const news = await this.newsModel.findOneAndDelete({ slug }).exec();
    if (news) {
      await this.loggerService.logDeletion(news.title, userId);
      console.log('Новина успішно видалена та залогована.');
      await this.imageService.removeUnused(
        this.configService.baseUrl,
        news,
        async (pattern) =>
          !!(await this.newsModel.exists({
            $or: [
              { content: pattern },
              { previewImg: pattern },
              { images: pattern },
            ],
          })),
      );
    } else {
      throw new NotFoundException('News not found');
    }
  }

  private generateSlug(title: string): string {
    return slugify(title, { lowercase: true })
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async incrementViews(slug: string): Promise<void> {
    const result = await this.newsModel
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
``;
