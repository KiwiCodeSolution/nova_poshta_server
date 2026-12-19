import { Injectable } from '@nestjs/common';
import { publicBaseUrl } from '../utils/base-url';

@Injectable()
export class ConfigService {
  get baseUrl(): string {
    return publicBaseUrl();
  }
}
