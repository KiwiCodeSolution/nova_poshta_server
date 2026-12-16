import { Injectable } from '@nestjs/common';
import { publicBaseUrl } from '../utils/base-url';

@Injectable()
export class ConfigService {
  get baseUrl(): string {
    return publicBaseUrl();
  }
  get frontendBaseUrl(): string {
    return process.env.FRONTEND_BASE_URL || 'http://localhost:3000'; // Фронтенд
  }
}
