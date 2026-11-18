import { ArrayMaxSize, ArrayUnique, IsArray, IsDateString, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateReservationDto {
  @IsOptional()
  @IsDateString()
  reservedAt?: string;

  @IsOptional()
  @IsDateString()
  reservationTime?: string;

  @IsInt()
  @Min(1)
  @Type(() => Number)
  partySize: number;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(3)
  @IsUUID('4', { each: true })
  tableIds?: string[];
}

export class AssignReservationTablesDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(3)
  @IsUUID('4', { each: true })
  tableIds?: string[];

  @IsOptional()
  @IsUUID('4')
  tableId?: string;
}


export class CheckAvailabilityDto {
  @IsDateString()
  at: string;

  @IsInt()
  @Min(1)
  @Type(() => Number)
  partySize: number;
}
