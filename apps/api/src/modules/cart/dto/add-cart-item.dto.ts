import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class AddCartItemDto {
  @ValidateIf((o) => !o.comboId)
  @IsUUID('4')
  dishId?: string;

  @ValidateIf((o) => !o.dishId)
  @IsUUID('4')
  comboId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
