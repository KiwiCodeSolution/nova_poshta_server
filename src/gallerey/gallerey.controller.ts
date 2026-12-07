import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { GallereyService } from './gallerey.service';
import { CreateGallereyDto } from './dto/createGallerey.dto';
import { UpdateGallereyDto } from './dto/updateGallerey.dto';
import { ListNewsDto } from '../news/dto/listNews.dto';

@Controller('gallerey')
export class GallereyController {
  constructor(private readonly gallereyService: GallereyService) {}

  // @Post('upload-preview')
  // async uploadPreviewImage(@Body() body: { previewImage: string, title: string }) {
  //   return this.newsService.uploadPreviewImage(body.previewImage, body.title);
  // }

  @Get('id/:id')
  async findById(@Param('id') id: string) {
    return this.gallereyService.findById(id);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(@Body() createGallereyDto: CreateGallereyDto) {
    return this.gallereyService.create(createGallereyDto);
  }

  // Без параметрів — стара повна відповідь (адмінка). З page/limit/section —
  // лише опубліковані, одна сторінка карток без повного тексту.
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
    if (page === undefined && limit === undefined && section === undefined) {
      return this.gallereyService.findAll();
    }
    return this.gallereyService.findPage(page, limit, section);
  }

  @Get(':slug')
  async findBySlug(@Param('slug') slug: string) {
    await this.gallereyService.incrementViews(slug);
    return this.gallereyService.findBySlug(slug);
  }

  @Put(':slug')
  @UseGuards(AuthGuard)
  update(
    @Param('slug') slug: string,
    @Body() updateGallereyDto: UpdateGallereyDto,
  ) {
    return this.gallereyService.update(slug, updateGallereyDto);
  }

  @Delete(':slug/:userId')
  @UseGuards(AuthGuard)
  delete(@Param('slug') slug: string, @Param('userId') userId: string) {
    return this.gallereyService.delete(slug, userId);
  }
}
