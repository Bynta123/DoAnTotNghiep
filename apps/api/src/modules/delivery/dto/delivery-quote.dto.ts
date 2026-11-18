import { IsLatitude, IsLongitude, IsString, IsOptional } from 'class-validator';

export class DeliveryQuoteDto {
  @IsLatitude()
  lat: number;

  @IsLongitude()
  lng: number;

  @IsOptional()
  @IsString()
  address?: string;
}
