import { IsIn, IsInt, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateTableDto {
  @IsString()
  @MaxLength(12)
  code: string;

  @IsInt()
  @IsIn([4, 6, 8, 10, 12])
  @Type(() => Number)
  capacity: number;

  @IsString()
  @IsIn(['A', 'B', 'C', 'D', 'E', 'F'])
  area: string;
}
