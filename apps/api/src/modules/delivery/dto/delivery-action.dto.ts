import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { DeliveryStatus } from '../delivery.entity';

export class AssignDeliveryDto {
  @IsUUID()
  shipperId: string;
}

export class UpdateDeliveryStatusDto {
  @IsEnum(DeliveryStatus)
  status: DeliveryStatus;

  @IsOptional()
  @IsString()
  failReason?: string;
}
