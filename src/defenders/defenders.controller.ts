import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { MAX_IMAGE_SIZE, saveImage } from 'src/files/save-upload';
import { DefendersService } from './defenders.service';
import { CreateDefenderDto } from './dto/create-defender.dto';
import { UpdateDefenderDto } from './dto/update-defender.dto';
import { Audit } from '../audit/audit.decorator';

const imageUpload = () =>
  FileInterceptor('image', {
    storage: memoryStorage(),
    limits: { fileSize: MAX_IMAGE_SIZE },
  });

@Controller('defenders')
export class DefendersController {
  constructor(private readonly defendersService: DefendersService) {}

  @Post()
  @Audit('defenders.create')
  @UseGuards(AuthGuard)
  @UseInterceptors(imageUpload())
  async create(
    @Body() dto: CreateDefenderDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    await saveImage(file, './uploads');
    return this.defendersService.create(dto, file);
  }

  @Get()
  findAll() {
    return this.defendersService.findAll();
  }

  @Get('active')
  findActive() {
    return this.defendersService.findActive();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.defendersService.findOne(id);
  }

  @Patch(':id')
  @Audit('defenders.update')
  @UseGuards(AuthGuard)
  @UseInterceptors(imageUpload())
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateDefenderDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    await saveImage(file, './uploads');
    return this.defendersService.update(id, dto, file);
  }

  @Patch(':id/hide')
  @Audit('defenders.hide')
  @UseGuards(AuthGuard)
  hide(@Param('id') id: string) {
    return this.defendersService.setActive(id, false);
  }

  @Patch(':id/show')
  @Audit('defenders.show')
  @UseGuards(AuthGuard)
  show(@Param('id') id: string) {
    return this.defendersService.setActive(id, true);
  }

  @Patch(':id/toggle')
  @Audit('defenders.toggle')
  @UseGuards(AuthGuard)
  toggle(@Param('id') id: string) {
    return this.defendersService.toggleActive(id);
  }

  @Delete(':id')
  @Audit('defenders.delete')
  @UseGuards(AuthGuard)
  remove(@Param('id') id: string) {
    return this.defendersService.remove(id);
  }
}
