import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

// root — керує користувачами адмінки; admin — решта адмінки
export const USER_ROLES = ['root', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

@Schema()
export class User {
  @Prop({ required: true })
  username: string;

  @Prop({ required: true, unique: true })
  email: string;

  // хеш не віддаємо за замовчуванням; для логіну — явно .select('+password')
  @Prop({ required: true, select: false })
  password: string;

  // скидання пароля: у БД лише хеш токена з листа
  @Prop({ select: false })
  resetTokenHash?: string;

  @Prop({ select: false })
  resetTokenExpires?: Date;

  // старі записи без поля вважаємо admin (див. roleOf)
  @Prop({ type: String, enum: USER_ROLES, default: 'admin' })
  role: UserRole;
}

export const UserSchema = SchemaFactory.createForClass(User);

export const roleOf = (user: { role?: string }): UserRole =>
  user.role === 'root' ? 'root' : 'admin';
