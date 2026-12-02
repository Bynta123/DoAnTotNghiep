import { Type } from 'class-transformer';
import {
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class DeliveryQuoteDto {
  @IsOptional()
  @Type(() => Number)
  @IsLatitude({ message: 'Vĩ độ (lat) không hợp lệ' })
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude({ message: 'Kinh độ (lng) không hợp lệ' })
  lng?: number;

  @IsOptional()
  @IsString({ message: 'Địa chỉ phải là chuỗi ký tự' })
  @MaxLength(500)
  address?: string;
}

export class GeocodeAddressDto {
  @IsString({ message: 'Địa chỉ tìm kiếm phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Vui lòng nhập địa chỉ cần tìm tọa độ' })
  @MaxLength(500)
  address: string;
}

export class ReverseGeocodeDto {
  @Type(() => Number)
  @IsLatitude({ message: 'Vĩ độ (lat) không hợp lệ' })
  lat: number;

  @Type(() => Number)
  @IsLongitude({ message: 'Kinh độ (lng) không hợp lệ' })
  lng: number;
}
