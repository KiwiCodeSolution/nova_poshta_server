import { Injectable } from '@nestjs/common';
import { ImageStore } from '../utils/images/image-store';

@Injectable()
export class ImageService extends ImageStore {
  constructor() {
    super('uploads_gallerey', '/uploads_gallerey');
  }
}
