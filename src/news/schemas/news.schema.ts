import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema()
export class News extends Document {
  @Prop({ required: true })
  title: string;

  @Prop({ required: true, unique: true })
  slug: string;

  @Prop({ type: [String], required: true })
  sections: string[];

  @Prop({ default: 0 })
  views: number;

  @Prop({ type: Date, required: false })
  datetime: Date;

  @Prop({ default: Date.now })
  createdAt: Date;

  @Prop({ required: false })
  author: string;

  @Prop({ type: String })
  previewImg: string;

  @Prop({ type: [String] })
  metaTags: string[];

  @Prop({ required: true })
  content: string;

  @Prop({ enum: ['published', 'created', 'archived'], default: 'created' })
  status: string;

  @Prop({ type: Date })
  publishDate: Date;

  @Prop({ type: String })
  previewText: string;

  // null — розсилки ще не було; у старих новин поля немає зовсім (вважаємо розісланими)
  @Prop({ type: Date, default: null, select: false })
  newsletterSentAt?: Date | null;

  images: string[];
}

export const NewsSchema = SchemaFactory.createForClass(News);

NewsSchema.index({ title: 'text', content: 'text', sections: 'text' });
// Публічний список: опубліковані від нових до старих
NewsSchema.index({ status: 1, publishDate: -1, _id: -1 });
