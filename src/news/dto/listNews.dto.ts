import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// Query для GET /news. Без жодного параметра віддається стара повна відповідь.
export class ListNewsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  // Назва розділу так, як вона збережена в новині («Звітність», «Стаття»…)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  section?: string;
}
