import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { UpdateUserDto } from './dto/update_user.dto';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async findAll(): Promise<User[]> {
    return this.userModel.find().lean().exec();
  }

  async findOne(id: string): Promise<User> {
    this.assertId(id);
    const user = await this.userModel.findById(id).lean().exec();
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    this.assertId(id);
    const existingUser = await this.userModel
      .findByIdAndUpdate(id, updateUserDto, { new: true })
      .lean()
      .exec();
    if (!existingUser) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    return existingUser;
  }

  async remove(id: string): Promise<User> {
    this.assertId(id);
    const deletedUser = await this.userModel
      .findByIdAndDelete(id)
      .lean()
      .exec();
    if (!deletedUser) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    return deletedUser;
  }

  // Лише для перевірки пароля при логіні: хеш у схемі select:false
  async findOneByUsername(username: string): Promise<User> {
    return this.userModel
      .findOne({ username: String(username) })
      .select('+password')
      .lean()
      .exec();
  }

  private assertId(id: string): void {
    if (!isValidObjectId(id)) {
      throw new BadRequestException('Invalid id');
    }
  }
}
