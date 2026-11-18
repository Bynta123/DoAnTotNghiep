import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreatePaymentDto {
  @IsUUID()
  orderId: string;

  @IsNotEmpty()
  @IsString()
  method: string;

  @IsOptional()
  @IsString()
  transferRef?: string;
}
