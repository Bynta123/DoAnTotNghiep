# AGENTS.md – Quy tắc làm việc cho dự án Ẩm Thực Miền Tây

> File này được đọc tự động ở đầu mỗi phiên làm việc. **Không sửa** nếu không có lý do.

## Tech Stack (BẮT BUỘC, không tự thay đổi)

| Layer | Công nghệ |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, TailwindCSS |
| Backend | NestJS (TypeScript), kiến trúc module hóa |
| Realtime | Socket.IO (NestJS WebSocket Gateway) |
| Database | PostgreSQL 16 + TypeORM (`synchronize: false`, dùng migrations) |
| Auth | JWT (access 15m + refresh 7d) + RBAC |
| Dev Infra | Docker Compose (PostgreSQL), pnpm workspaces: `apps/web`, `apps/api` |

## Cấu trúc thư mục

```
DoAnTotNghiep/
├── apps/
│   ├── api/                    # NestJS backend
│   │   └── src/
│   │       ├── database/       # DataSource, migrations, seed
│   │       └── modules/        # Các NestJS module theo chức năng
│   └── web/                    # Next.js frontend
│       └── src/app/            # App Router pages
├── docs/                       # Tài liệu: ERD, PLAN, ASSUMPTIONS
├── docker-compose.yml
├── .env.example
└── pnpm-workspace.yaml
```

## Vai trò người dùng (RBAC)

| Role | Quyền chính |
|---|---|
| `CUSTOMER` | Xem menu, đặt đơn, đặt bàn, xem lịch sử, đánh giá |
| `ADMIN` | Toàn quyền: CRUD menu/nhân viên/kho/báo cáo/kiểm duyệt |
| `CASHIER` | Xác nhận đơn, xác nhận thanh toán, in hóa đơn |
| `KITCHEN` | Xem KDS, cập nhật trạng thái nấu |
| `SHIPPER` | Nhận đơn giao, cập nhật trạng thái giao hàng |

## Nguyên tắc Backend (NestJS)

1. **Module hóa**: mỗi chức năng = 1 module riêng (controller, service, entity, DTO)
2. **Logic nghiệp vụ trong service, KHÔNG trong controller**
3. **DTO validate bằng `class-validator`** với pipe `ValidationPipe({ whitelist: true })`
4. **Migration**: mọi thay đổi schema phải tạo migration mới, KHÔNG dùng `synchronize: true`
5. **Guard**: `JwtAuthGuard` + `RolesGuard` + decorator `@Roles()` cho RBAC
6. **Bảo mật**: hash password bằng `argon2`, không commit `.env`
7. **Tiền tệ**: lưu `numeric(12,0)` (VND, không có xu)

## Nguyên tắc Frontend (Next.js)

1. Dùng **App Router** (`src/app/`)
2. **Tiếng Việt** toàn bộ giao diện
3. Bảng màu miền Tây: xanh sông nước (`river`, `mekong`), nâu gỗ (`wood`), vàng lúa (`paddy`)
4. Responsive: mobile-first

## Lộ trình Phase

| Phase | Nội dung | Tuần |
|---|---|---|
| 0 | Khởi tạo (done ✅) | 1 |
| 1 | Auth + RBAC | 1 |
| 2 | Thực đơn (CRUD + UI) | 2 |
| 3 | Giỏ hàng + Đơn hàng | 3 |
| 4 | KDS Realtime (Socket.IO) | 4 |
| 5 | Thanh toán COD/VietQR + PDF | 4 |
| 6 | Giao hàng 5km | 5 |
| 7 | Đặt bàn | 5 |
| 8 | Kho nguyên liệu | 6 |
| 9 | Tích điểm + hạng thành viên | 6 |
| 10 | Đánh giá & kiểm duyệt | 7 |
| 11 | Gợi ý món | 7 |
| 12 | Thống kê & báo cáo | 7 |
| 13 | Hoàn thiện, test, demo | 8 |

## Lệnh hay dùng

```bash
# Chạy dev (cả web + api)
pnpm dev

# Chỉ API
pnpm --filter api dev

# Migration
pnpm --filter api migration:run
pnpm --filter api migration:revert
pnpm --filter api migration:generate --name=TenMigration

# Seed dữ liệu
pnpm --filter api seed

# Docker
docker-compose up -d    # Khởi động PostgreSQL
docker-compose down     # Dừng
```

## Giả định quan trọng (xem thêm docs/ASSUMPTIONS.md)

- VietQR: xác nhận thủ công bởi thu ngân (không tích hợp API ngân hàng tự động)
- Khoảng cách giao hàng: dùng công thức Haversine (đường chim bay)
- Geocoding: dùng Nominatim (OpenStreetMap, free) hoặc mock khi không có mạng
- Bán kính giao hàng: 5km, cấu hình qua `DELIVERY_RADIUS_KM` trong `.env`
