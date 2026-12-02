import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import type {
  KitchenRequestDirection,
  KitchenRequestType,
} from '../order.entity';

export class CreateKitchenRequestDto {
  @IsIn(['CASHIER_TO_KITCHEN', 'KITCHEN_TO_CASHIER'])
  direction: KitchenRequestDirection;

  @IsIn(['MODIFICATION', 'RUSH', 'ISSUE'])
  type: KitchenRequestType;

  @IsString()
  @IsNotEmpty({ message: 'Nội dung yêu cầu không được để trống' })
  @MaxLength(500)
  message: string;
}

export class TogglePriorityDto {
  @IsBoolean()
  isPriority: boolean;
}

export class UpdateOrderItemNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string | null;
}
