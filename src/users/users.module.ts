import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersService } from './users.service';
import { UserController } from './users.controller';
import { User, UserSchema } from './schemas/user.schema';

// Global: AuthGuard (у кожному модулі з адмін-ендпоінтами) перевіряє користувача через UsersService
@Global()
@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
  ],
  controllers: [UserController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UserModule {}
