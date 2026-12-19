import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { MAX_IMAGE_SIZE, saveImage } from 'src/files/save-upload';
import { CreatePpoDto } from './dto/create-ppo.dto';
import { UpdatePpoDto } from './dto/update-ppo.dto';
import { PpoService } from './ppo.service';
import { Audit } from '../audit/audit.decorator';

@Controller('ppo')
export class PpoController {
  constructor(private readonly ppoService: PpoService) {}

  @Post()
  @Audit('ppo.create')
  @UseGuards(AuthGuard)
  async create(@Body() createPpoDto: CreatePpoDto) {
    return this.ppoService.create(createPpoDto);
  }

  @Get()
  async findAll() {
    return this.ppoService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.ppoService.findOne(id);
  }

  @Get('link/:slug')
  async findOneByLink(@Param('slug') slug: string) {
    const link = `/ppo/${slug}`;
    return this.ppoService.findOneByLink(link);
  }

  @Put(':id/:link')
  @Audit('ppo.update')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'avatar', maxCount: 1 },
        { name: 'image', maxCount: 1 },
      ],
      { storage: memoryStorage(), limits: { fileSize: MAX_IMAGE_SIZE } },
    ),
  )
  async update(
    @Param('id') id: string,
    @UploadedFiles()
    files: { avatar?: Express.Multer.File[]; image?: Express.Multer.File[] },
    @Body() dto: UpdatePpoDto,
  ) {
    const image = files?.image?.[0];
    const avatar = files?.avatar?.[0];
    await saveImage(image, './images/ppo');
    await saveImage(avatar, './images/ppo');
    return this.ppoService.updateWithFiles(id, dto, image, avatar);
  }

  @Delete(':id')
  @Audit('ppo.delete')
  @UseGuards(AuthGuard)
  async remove(@Param('id') id: string) {
    return this.ppoService.remove(id);
  }
}
