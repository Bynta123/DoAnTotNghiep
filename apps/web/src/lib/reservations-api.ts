import { fetchApi } from './api-client';

export enum ReservationStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  SEATED = 'SEATED',
  CANCELLED = 'CANCELLED',
  NO_SHOW = 'NO_SHOW',
}

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  [ReservationStatus.PENDING]: 'Chờ xác nhận',
  [ReservationStatus.CONFIRMED]: 'Đã xác nhận',
  [ReservationStatus.SEATED]: 'Đã nhận bàn',
  [ReservationStatus.CANCELLED]: 'Đã hủy',
  [ReservationStatus.NO_SHOW]: 'Vắng mặt',
};

export interface Reservation {
  id: string;
  customerId?: string;
  userId?: string;
  partySize: number;
  reservedAt?: string;
  reservationTime?: string;
  tableId?: string | null;
  table?: { id: string; code: string; capacity: number } | null;
  tables?: Array<{ id: string; code: string; capacity: number; area?: string }>;
  status: ReservationStatus;
  note?: string | null;
  createdAt: string;
}

export interface CreateReservationDto {
  partySize: number;
  reservedAt?: string;
  reservationTime?: string;
  note?: string;
  tableIds?: string[];
}

export interface TableOption {
  tableIds: string[];
  tables: Array<{ id: string; code: string; capacity: number; area: string }>;
  capacity: number;
  area: string;
}

export interface TableAvailability {
  at: string;
  partySize: number;
  areas: string[];
  options: TableOption[];
}

export interface DiningTable {
  id: string;
  code: string;
  area: string;
  capacity: number;
  isActive: boolean;
}

export async function fetchTableAvailability(at: string, partySize: number): Promise<TableAvailability> {
  const query = new URLSearchParams({ at, partySize: String(partySize) });
  return fetchApi<TableAvailability>(`/reservations/availability?${query}`);
}

export async function fetchAllDiningTables(): Promise<DiningTable[]> {
  return fetchApi<DiningTable[]>('/tables/admin/all');
}

export async function createDiningTable(table: Omit<DiningTable, 'id' | 'isActive'>): Promise<DiningTable> {
  return fetchApi<DiningTable>('/tables/admin', { method: 'POST', body: JSON.stringify(table) });
}

export async function archiveDiningTable(id: string): Promise<DiningTable> {
  return fetchApi<DiningTable>(`/tables/admin/${id}/archive`, { method: 'PATCH' });
}

export async function assignReservationTables(id: string, tableIds: string[]) {
  return fetchApi<Reservation>(`/reservations/admin/${id}/confirm`, {
    method: 'PATCH',
    body: JSON.stringify({ tableIds }),
  });
}

export async function checkInReservation(id: string) {
  return fetchApi<Reservation>(`/reservations/admin/${id}/check-in`, { method: 'PATCH' });
}

export async function fetchMyReservations(): Promise<Reservation[]> {
  return fetchApi<Reservation[]>('/reservations/my');
}

export async function createReservation(dto: CreateReservationDto): Promise<Reservation> {
  const payload = {
    partySize: Number(dto.partySize),
    reservedAt: dto.reservedAt || dto.reservationTime,
    reservationTime: dto.reservationTime || dto.reservedAt,
    note: dto.note,
    tableIds: dto.tableIds,
  };
  return fetchApi<Reservation>('/reservations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cancelReservation(id: string): Promise<Reservation> {
  return fetchApi<Reservation>(`/reservations/${id}/cancel`, {
    method: 'PATCH',
  });
}
