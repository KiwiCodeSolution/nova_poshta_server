import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  Param,
  HttpStatus,
  Get,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { safeFilePath } from './safe-file-path';
import { MAX_DOCUMENT_SIZE, saveDocument } from './save-upload';
import { Express } from 'express';
import { join } from 'path';
import { Response } from 'express';
import { Audit } from '../audit/audit.decorator';

const documentsDir = () => join(process.cwd(), 'doc');

@Controller('files')
export class FilesController {
  @Post('upload')
  @Audit('files.upload')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_DOCUMENT_SIZE },
    }),
  )
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    const fileName = await saveDocument(file, documentsDir());
    return { message: 'Файл успішно завантажено або оновлено', fileName };
  }

  @Get(':filename')
  async getFile(@Param('filename') filename: string, @Res() res: Response) {
    const filePath = safeFilePath(documentsDir(), filename);
    return res.sendFile(filePath, (err) => {
      if (err) {
        console.error('Помилка при відправці файлу:', err);
        // клієнт обірвав завантаження: відповідь уже пішла, друга спроба валить процес
        if (res.headersSent) return;
        res.status(HttpStatus.NOT_FOUND).send('Файл не знайдено');
      }
    });
  }
}
