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
import { NewsService } from './news.service';
import { CreateNewsDto } from './dto/createNews.dto';
import { UpdateNewsDto } from './dto/updateNews.dto';
import { ListNewsDto } from './dto/listNews.dto';

@Controller('news')
export class NewsController {
  constructor(private readonly newsService: NewsService) {}

  // @Post('upload-preview')
  // async uploadPreviewImage(@Body() body: { previewImage: string, title: string }) {
  //   return this.newsService.uploadPreviewImage(body.previewImage, body.title);
  // }

  @Get('id/:id')
  async findById(@Param('id') id: string) {
    return this.newsService.findById(id);
  }

  @Post('search')
  searchNews(@Body() searchParams: any) {
    return this.newsService.searchNews(searchParams);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(@Body() createNewsDto: CreateNewsDto) {
    return this.newsService.create(createNewsDto);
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
      return this.newsService.findAll();
    }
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
  @UseGuards(AuthGuard)
  update(@Param('slug') slug: string, @Body() updateNewsDto: UpdateNewsDto) {
    return this.newsService.update(slug, updateNewsDto);
  }

  @Delete(':slug/:userId')
  @UseGuards(AuthGuard)
  delete(@Param('slug') slug: string, @Param('userId') userId: string) {
    return this.newsService.delete(slug, userId);
  }
}
