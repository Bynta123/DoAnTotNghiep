import { IsEnum, IsUUID } from 'class-validator';
import { KitchenStatus } from '../../order.enums';

export class UpdateKitchenItemStatusDto {
  @IsUUID()
  orderItemId: string;

  @IsEnum(KitchenStatus)
  status: KitchenStatus;
}
