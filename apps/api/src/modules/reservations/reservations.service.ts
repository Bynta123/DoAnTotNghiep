import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, IsNull, LessThan, Not, Repository } from 'typeorm';
import { Reservation, ReservationStatus } from './reservation.entity';
import { DiningTable, TableStatus } from '../tables/dining-table.entity';
import {
  AssignReservationTablesDto,
  CheckAvailabilityDto,
  CreateReservationDto,
} from './dto/reservation.dto';

const SLOT_MINUTES = 90;
const NO_SHOW_GRACE_MINUTES = 60;
const RESERVABLE_AREAS = ['A', 'B', 'C', 'D', 'E', 'F'];

@Injectable()
export class ReservationsService implements OnModuleInit, OnModuleDestroy {
  private expirationTimer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Reservation)
    private readonly reservationRepo: Repository<Reservation>,
    @InjectRepository(DiningTable)
    private readonly tableRepo: Repository<DiningTable>,
  ) {}

  onModuleInit() {
    void this.expireUnattendedReservations();
    this.expirationTimer = setInterval(
      () => void this.expireUnattendedReservations(),
      60_000,
    );
    this.expirationTimer.unref();
  }

  onModuleDestroy() {
    if (this.expirationTimer) clearInterval(this.expirationTimer);
  }

  private async expireUnattendedReservations() {
    try {
      const cutoff = new Date(Date.now() - NO_SHOW_GRACE_MINUTES * 60_000);
      await this.reservationRepo.update(
        {
          status: ReservationStatus.CONFIRMED,
          reservedAt: LessThan(cutoff),
          checkedInAt: IsNull(),
        },
        { status: ReservationStatus.NO_SHOW },
      );
    } catch (err: any) {
      // Tránh unhandled rejection nếu database chưa chạy migration
      // Sẽ hoạt động bình thường ngay khi migration:run được thực thi
    }
  }

  private tableIdsOf(reservation: Reservation): string[] {
    return reservation.tableIds?.length
      ? reservation.tableIds
      : reservation.tableId
        ? [reservation.tableId]
        : [];
  }

  private async occupiedTableIds(at: Date, excludeReservationId?: string) {
    const windowStart = new Date(at.getTime() - SLOT_MINUTES * 60_000);
    const windowEnd = new Date(at.getTime() + SLOT_MINUTES * 60_000);
    const reservations = await this.reservationRepo.find({
      where: {
        reservedAt: Between(windowStart, windowEnd),
        status: In([ReservationStatus.CONFIRMED, ReservationStatus.SEATED]),
        ...(excludeReservationId ? { id: Not(excludeReservationId) } : {}),
      },
    });
    return new Set(reservations.flatMap((item) => this.tableIdsOf(item)));
  }

  private buildTableOptions(tables: DiningTable[], partySize: number) {
    const options: Array<{
      tableIds: string[];
      tables: DiningTable[];
      capacity: number;
      area: string;
    }> = [];
    const addOption = (group: DiningTable[]) => {
      const capacity = group.reduce((sum, table) => sum + table.capacity, 0);
      if (capacity >= partySize) {
        options.push({
          tableIds: group.map((table) => table.id),
          tables: group,
          capacity,
          area: group[0].area,
        });
      }
    };

    for (let first = 0; first < tables.length; first += 1) {
      addOption([tables[first]]);
      for (let second = first + 1; second < tables.length; second += 1) {
        if (tables[first].area !== tables[second].area) continue;
        addOption([tables[first], tables[second]]);
        for (let third = second + 1; third < tables.length; third += 1) {
          if (tables[first].area === tables[third].area) {
            addOption([tables[first], tables[second], tables[third]]);
          }
        }
      }
    }

    return options.sort(
      (left, right) =>
        left.tableIds.length - right.tableIds.length ||
        left.capacity - right.capacity ||
        left.area.localeCompare(right.area),
    );
  }

  private async validateTableSelection(
    tableIds: string[],
    partySize: number,
    reservedAt: Date,
    reservationId?: string,
  ) {
    if (tableIds.length < 1 || tableIds.length > 3) {
      throw new BadRequestException('Vui lòng chọn từ 1 đến 3 bàn trong cùng một khu');
    }

    const tables = await this.tableRepo.find({
      where: { id: In(tableIds), isActive: true, status: TableStatus.AVAILABLE },
    });
    if (tables.length !== tableIds.length) {
      throw new BadRequestException('Một hoặc nhiều bàn vừa được đặt hoặc không còn hoạt động');
    }
    if (new Set(tables.map((table) => table.area)).size !== 1) {
      throw new BadRequestException('Chỉ có thể ghép các bàn trong cùng một khu');
    }
    if (tables.reduce((total, table) => total + table.capacity, 0) < partySize) {
      throw new BadRequestException('Tổng sức chứa bàn nhỏ hơn số khách');
    }

    const occupied = await this.occupiedTableIds(reservedAt, reservationId);
    if (tables.some((table) => occupied.has(table.id))) {
      throw new BadRequestException('Bàn vừa được khách khác đặt cho khung giờ này');
    }
    return tables.sort((left, right) => left.code.localeCompare(right.code));
  }

  async checkAvailability(dto: CheckAvailabilityDto) {
    await this.expireUnattendedReservations();
    const at = new Date(dto.at);
    const occupied = await this.occupiedTableIds(at);
    const tables = await this.tableRepo.find({
      where: { isActive: true, status: TableStatus.AVAILABLE, capacity: Not(0) },
      order: { area: 'ASC', code: 'ASC' },
    });
    const available = tables.filter((table) => !occupied.has(table.id));
    return {
      at: dto.at,
      partySize: dto.partySize,
      areas: RESERVABLE_AREAS,
      options: this.buildTableOptions(available, dto.partySize),
    };
  }

  async create(customerId: string, dto: CreateReservationDto) {
    const rawDate = dto.reservedAt || dto.reservationTime;
    if (!rawDate) throw new BadRequestException('Vui lòng chọn ngày và giờ đặt bàn');
    const reservedAt = new Date(rawDate);
    if (Number.isNaN(reservedAt.getTime()) || reservedAt <= new Date()) {
      throw new BadRequestException('Thời gian đặt bàn phải ở tương lai');
    }

    const tables = dto.tableIds?.length
      ? await this.validateTableSelection(dto.tableIds, dto.partySize, reservedAt)
      : [];
    const reservation = this.reservationRepo.create({
      customerId,
      reservedAt,
      partySize: dto.partySize,
      status: tables.length ? ReservationStatus.CONFIRMED : ReservationStatus.PENDING,
      tableId: tables[0]?.id ?? null,
      tableIds: tables.map((table) => table.id),
      ...(dto.note ? { note: dto.note } : {}),
    });
    const saved = await this.reservationRepo.save(reservation);
    return Object.assign(saved, {
      tables,
      reservationTime: saved.reservedAt.toISOString(),
    });
  }

  async findMyReservations(customerId: string) {
    await this.expireUnattendedReservations();
    const list = await this.reservationRepo.find({
      where: { customerId },
      relations: ['table'],
      order: { reservedAt: 'DESC' },
    });
    return this.attachTables(list);
  }

  async findAll() {
    await this.expireUnattendedReservations();
    const list = await this.reservationRepo.find({
      relations: ['customer', 'table'],
      order: { reservedAt: 'DESC' },
    });
    return this.attachTables(list);
  }

  private async attachTables(list: Reservation[]) {
    const ids = [...new Set(list.flatMap((reservation) => this.tableIdsOf(reservation)))];
    const tables = ids.length ? await this.tableRepo.findBy({ id: In(ids) }) : [];
    const byId = new Map(tables.map((table) => [table.id, table]));
    return list.map((reservation) => {
      const selectedTables = this.tableIdsOf(reservation)
        .map((id) => byId.get(id))
        .filter((table): table is DiningTable => Boolean(table));
      return Object.assign(reservation, {
        tables: selectedTables,
        reservationTime: reservation.reservedAt.toISOString(),
      });
    });
  }

  async assignTables(reservationId: string, dto: AssignReservationTablesDto) {
    await this.expireUnattendedReservations();
    const reservation = await this.reservationRepo.findOne({ where: { id: reservationId } });
    if (!reservation) throw new NotFoundException('Không tìm thấy đặt bàn');
    if ([ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW].includes(reservation.status)) {
      throw new BadRequestException('Không thể xếp bàn cho lượt đặt đã hủy hoặc vắng mặt');
    }
    const selectedIds = dto.tableIds ?? (dto.tableId ? [dto.tableId] : []);
    const tables = await this.validateTableSelection(
      selectedIds,
      reservation.partySize,
      reservation.reservedAt,
      reservation.id,
    );
    reservation.tableIds = tables.map((table) => table.id);
    reservation.tableId = tables[0].id;
    reservation.status = ReservationStatus.CONFIRMED;
    return this.reservationRepo.save(reservation);
  }

  async checkIn(reservationId: string) {
    const reservation = await this.reservationRepo.findOne({ where: { id: reservationId } });
    if (!reservation) throw new NotFoundException('Không tìm thấy đặt bàn');
    if (reservation.status !== ReservationStatus.CONFIRMED) {
      throw new BadRequestException('Chỉ nhận check-in cho lượt đặt đã xác nhận');
    }
    if (Date.now() > reservation.reservedAt.getTime() + NO_SHOW_GRACE_MINUTES * 60_000) {
      reservation.status = ReservationStatus.NO_SHOW;
      await this.reservationRepo.save(reservation);
      throw new BadRequestException('Đã quá thời gian check-in một tiếng');
    }
    reservation.status = ReservationStatus.SEATED;
    reservation.checkedInAt = new Date();
    return this.reservationRepo.save(reservation);
  }

  async cancel(reservationId: string) {
    const reservation = await this.reservationRepo.findOne({ where: { id: reservationId } });
    if (!reservation) throw new NotFoundException('Không tìm thấy đặt bàn');
    if ([ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW].includes(reservation.status)) {
      throw new BadRequestException('Lượt đặt bàn này đã kết thúc');
    }
    reservation.status = ReservationStatus.CANCELLED;
    return this.reservationRepo.save(reservation);
  }
}
