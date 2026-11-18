import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { OrderFulfillment } from '../order.enums';

export class CreateOrderDto {
  @IsEnum(OrderFulfillment)
  fulfillment: OrderFulfillment;

  @IsOptional()
  @IsUUID('4')
  addressId?: string;

  @IsOptional()
  @IsUUID('4')
  tableId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  promotionCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
