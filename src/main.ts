import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as bodyParser from 'body-parser';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // За nginx: клієнтський IP беремо з X-Forwarded-For (один проксі). Від нього залежить
  // ліміт запитів. [DevOps: nginx має передавати X-Forwarded-For]
  app.set('trust proxy', 1);

  // не показуємо, на чому зроблений сервер
  app.disable('x-powered-by');

  app.enableCors({
    // localhost — для локальної розробки
    origin: ['https://profspilka.org', 'http://localhost:3000'],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  app.setGlobalPrefix('bc');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
  // CSP-звіти браузер шле зі своїм Content-Type; маленький ліміт, бо маршрут публічний.
  // Має стояти перед загальним парсером з лімітом 40 МБ
  app.use(
    '/bc/csp-report',
    bodyParser.json({
      type: [
        'application/csp-report',
        'application/reports+json',
        'application/json',
      ],
      limit: '16kb',
    }),
  );
  // Картинки з редактора йдуть окремим multipart-запитом; у JSON лишається лише старий base64-шлях
  app.use(bodyParser.json({ limit: '40mb' }));
  app.use(bodyParser.urlencoded({ limit: '40mb', extended: true }));
  app.useLogger(new Logger());
  app.useStaticAssets(join(__dirname, '..', 'ppo_images'));
  await app.listen(5000);
}
bootstrap();
