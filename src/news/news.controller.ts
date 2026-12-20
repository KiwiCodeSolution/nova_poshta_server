import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard, AuthUser } from 'src/auth/auth.guard';
import { FormThrottlerGuard } from '../protection/form-throttler.guard';
import { LIMITS } from '../protection/limits';
import { NewsService } from './news.service';
import { CreateNewsDto } from './dto/createNews.dto';
import { UpdateNewsDto } from './dto/updateNews.dto';
import { ListNewsDto } from './dto/listNews.dto';
import { Audit } from '../audit/audit.decorator';

@Controller('news')
export class NewsController {
  constructor(private readonly newsService: NewsService) {}

  // @Post('upload-preview')
  // async uploadPreviewImage(@Body() body: { previewImage: string, title: string }) {
  //   return this.newsService.uploadPreviewImage(body.previewImage, body.title);
  // }

  // Зображення з редактора TinyMCE: до 30 МБ, далі sharp зменшує й конвертує у WebP
  @Post('upload-image')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 30 * 1024 * 1024, files: 1 },
    }),
  )
  uploadImage(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Файл не передано');
    return this.newsService.uploadImage(file.buffer);
  }

  // Адмінка: сторінка редагування бачить будь-який статус
  @Get('id/:id')
  @UseGuards(AuthGuard)
  async findById(@Param('id') id: string) {
    return this.newsService.findById(id);
  }

  // Адмінка: повний список усіх статусів (публічний список — GET /news?page=…)
  @Get('admin/list')
  @UseGuards(AuthGuard)
  findAllForAdmin() {
    return this.newsService.findAll();
  }

  // Адмінка: перегляд чернетки/архіву за slug, без лічильника переглядів
  @Get('preview/:slug')
  @UseGuards(AuthGuard)
  findPreview(@Param('slug') slug: string) {
    return this.newsService.findPreview(slug);
  }

  @Post('search')
  @UseGuards(FormThrottlerGuard)
  @Throttle({ default: LIMITS.search })
  searchNews(@Body() searchParams: any) {
    return this.newsService.searchNews(searchParams);
  }

  @Post()
  @Audit('news.create')
  @UseGuards(AuthGuard)
  create(@Body() createNewsDto: CreateNewsDto) {
    return this.newsService.create(createNewsDto);
  }

  // Лише опубліковані, одна сторінка карток без повного тексту. Без параметрів —
  // перша сторінка (повного списку з чернетками публічно немає: див. admin/list).
  @Get()
  findAll(
    @Query(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    query: ListNewsDto,
  ) {
    const { page, limit, section } = query;
    return this.newsService.findPage(page, limit, section);
  }

  // Має стояти перед ':slug'
  @Get('sitemap')
  findSitemap() {
    return this.newsService.findSitemap();
  }

  @Get(':slug')
  async findBySlug(@Param('slug') slug: string) {
    await this.newsService.incrementViews(slug);
    return this.newsService.findBySlug(slug);
  }

  @Put(':slug')
  @Audit('news.update')
  @UseGuards(AuthGuard)
  update(@Param('slug') slug: string, @Body() updateNewsDto: UpdateNewsDto) {
    return this.newsService.update(slug, updateNewsDto);
  }

  @Delete(':slug/:userId')
  @Audit('news.delete')
  @UseGuards(AuthGuard)
  // :userId в адресі лишився для сумісності з фронтом; автор дії — з токена
  delete(@Param('slug') slug: string, @Req() req: { user: AuthUser }) {
    return this.newsService.delete(slug, req.user.username);
  }
}
