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
import { AuthGuard, AuthUser } from 'src/auth/auth.guard';
import { GallereyService } from './gallerey.service';
import { CreateGallereyDto } from './dto/createGallerey.dto';
import { UpdateGallereyDto } from './dto/updateGallerey.dto';
import { ListNewsDto } from '../news/dto/listNews.dto';
import { Audit } from '../audit/audit.decorator';

@Controller('gallerey')
export class GallereyController {
  constructor(private readonly gallereyService: GallereyService) {}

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
    return this.gallereyService.uploadImage(file.buffer);
  }

  // Адмінка: сторінка редагування бачить будь-який статус
  @Get('id/:id')
  @UseGuards(AuthGuard)
  async findById(@Param('id') id: string) {
    return this.gallereyService.findById(id);
  }

  // Адмінка: повний список усіх статусів (публічний список — GET /gallerey?page=…)
  @Get('admin/list')
  @UseGuards(AuthGuard)
  findAllForAdmin() {
    return this.gallereyService.findAll();
  }

  // Адмінка: перегляд чернетки/архіву за slug, без лічильника переглядів
  @Get('preview/:slug')
  @UseGuards(AuthGuard)
  findPreview(@Param('slug') slug: string) {
    return this.gallereyService.findPreview(slug);
  }

  @Post()
  @Audit('gallerey.create')
  @UseGuards(AuthGuard)
  create(@Body() createGallereyDto: CreateGallereyDto) {
    return this.gallereyService.create(createGallereyDto);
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
    return this.gallereyService.findPage(page, limit, section);
  }

  @Get(':slug')
  async findBySlug(@Param('slug') slug: string) {
    await this.gallereyService.incrementViews(slug);
    return this.gallereyService.findBySlug(slug);
  }

  @Put(':slug')
  @Audit('gallerey.update')
  @UseGuards(AuthGuard)
  update(
    @Param('slug') slug: string,
    @Body() updateGallereyDto: UpdateGallereyDto,
  ) {
    return this.gallereyService.update(slug, updateGallereyDto);
  }

  @Delete(':slug/:userId')
  @Audit('gallerey.delete')
  @UseGuards(AuthGuard)
  // :userId в адресі лишився для сумісності з фронтом; автор дії — з токена
  delete(@Param('slug') slug: string, @Req() req: { user: AuthUser }) {
    return this.gallereyService.delete(slug, req.user.username);
  }
}
