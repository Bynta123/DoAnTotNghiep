# 🌾 Hương Quê – Hệ Thống Quản Lý & Kinh Doanh Ẩm Thực Miền Tây

> **Đồ án tốt nghiệp**: Xây dựng hệ thống web đặt món, quản lý nhà hàng ẩm thực miền Tây sông nước với kiến trúc Monorepo, realtime KDS và quản trị toàn diện.

---

## 📖 Giới thiệu

**Hương Quê** là nền tảng quản lý và phục vụ thực khách chuyên biệt cho chuỗi ẩm thực miền Tây Nam Bộ. Hệ thống kết hợp giữa trải nghiệm đặt món trực tuyến đậm nét văn hóa sông nước Cửu Long và hệ thống vận hành nội bộ khép kín cho nhà hàng (bếp KDS realtime, thu ngân, giao hàng 5km, kho nguyên liệu và quản trị tổng hợp).

---

## 🛠️ Công nghệ sử dụng (Tech Stack)

| Thành phần | Công nghệ | Chi tiết |
|---|---|---|
| **Kiến trúc Monorepo** | pnpm Workspaces | Quản lý đa ứng dụng `apps/web` và `apps/api` |
| **Frontend** | **Next.js 14** (App Router), TypeScript, TailwindCSS | Giao diện tối sang trọng (Dark Luxury), chuẩn mobile-first, bảng màu miền Tây (`river`, `mekong`, `wood`, `paddy`) |
| **Backend** | **NestJS** (TypeScript) | Kiến trúc Module hóa, Controller - Service - DTO - Entity |
| **Realtime** | **Socket.IO** (NestJS WebSocket Gateway) | Truyền tải trạng thái đơn hàng tức thì cho màn hình bếp (KDS) và khách hàng |
| **Cơ sở dữ liệu** | **PostgreSQL 16** + **TypeORM** | `synchronize: false`, quản lý schema an toàn 100% bằng Migrations |
| **Xác thực & Bảo mật** | JWT + RBAC | Access token (15m) + Refresh token (7d), mã hóa mật khẩu bằng `argon2` |
| **DevOps & Môi trường** | Docker & Docker Compose | Container hóa PostgreSQL phục vụ môi trường phát triển cục bộ |

---

## 🌟 Các phân hệ & Vai trò người dùng (RBAC)

Hệ thống phân quyền 5 nhóm vai trò độc lập:

1. **Khách hàng (`CUSTOMER`)**:
   - Khám phá thực đơn đặc sản theo vùng miền (13 tỉnh miền Tây), khẩu vị (chua, cay, ngọt, mặn, béo, đậm đà), mức giá.
   - Đặt đơn với 3 phương thức: **Giao hàng tận nơi (5km)**, **Tự đến lấy**, **Ăn tại quán**.
   - Đặt bàn trực tuyến, tự động kiểm tra bàn trống tránh trùng lặp khung giờ.
   - Thanh toán linh hoạt: **Tiền mặt (COD)** hoặc **VietQR** chuẩn ngân hàng.
   - Tích điểm hội viên tự động, thăng hạng (Đồng, Bạc, Vàng, Bạch Kim, Kim Cương) và trừ điểm giảm tiền.
   - Đánh giá món ăn & theo dõi lịch sử đơn hàng.

2. **Bếp (`KITCHEN`)**:
   - Màn hình **KDS (Kitchen Display System)** hoạt động Realtime qua WebSocket.
   - Nhận thông báo âm thanh và hiệu ứng ngay khi khách chốt đơn.
   - Chuyển trạng thái nấu cho từng món: *Chờ chế biến* ➔ *Đang nấu* ➔ *Sẵn sàng*.

3. **Thu ngân (`CASHIER`)**:
   - Quản lý danh sách đơn hàng cần xác nhận thanh toán.
   - Kiểm tra đối soát VietQR và tiền mặt, bấm xác nhận thanh toán tức thì.
   - Xuất và in hóa đơn thanh toán PDF trực tiếp tại quầy.

4. **Nhân viên giao hàng (`SHIPPER`)**:
   - Nhận đơn hàng được phân công trong bán kính cho phép.
   - Kiểm tra địa chỉ, số điện thoại khách hàng (hỗ trợ gọi nhanh 1-chạm).
   - Cập nhật tiến trình: *Bắt đầu giao* ➔ *Đã giao xong* hoặc *Báo giao thất bại* kèm lý do.

5. **Quản trị viên (`ADMIN`)**:
   - **Dashboard báo cáo**: Doanh thu, số lượng đơn theo hình thức, sản phẩm bán chạy, tỷ lệ hoàn tất.
   - **Quản lý thực đơn**: CRUD danh mục, món ăn, vùng miền, ảnh món, combo, mã khuyến mãi.
   - **Quản lý nhân viên**: Cấp tài khoản nội bộ và phân quyền nhân sự.
   - **Quản lý kho nguyên liệu**: Định lượng công thức món, tự động trừ kho khi nấu, cảnh báo sắp hết hàng.
   - **Kiểm duyệt đánh giá**: Phê duyệt hoặc từ chối phản hồi từ khách hàng, phản hồi chính thức từ quán.
   - **Quản lý bàn & đặt chỗ**: Sơ đồ bàn ăn, gán bàn cho khách đặt trước.

---

## 📂 Cấu trúc thư mục Monorepo

```
DoAnTotNghiep/
├── apps/
│   ├── api/                     # NestJS Backend Application
│   │   ├── src/
│   │   │   ├── common/          # Guards, Decorators, Filters, Utils
│   │   │   ├── database/        # TypeORM DataSource, Migrations, Seed script
│   │   │   └── modules/         # Các Module nghiệp vụ (auth, menu, orders, tables, ...)
│   │   └── test/
│   │
│   └── web/                     # Next.js 14 Frontend Application
│       ├── src/
│       │   ├── app/             # App Router: (customer), (auth), admin, cashier, shipper
│       │   ├── components/      # UI components, Header, Footer, Logo, Dialog, Toast
│       │   ├── context/         # AuthContext, Global state
│       │   └── lib/             # API client, config, formatters, status tokens
│       └── tailwind.config.js   # Cấu hình Design tokens (surface, river, mekong, wood, paddy)
│
├── docs/                        # Tài liệu đặc tả: ERD, Kế hoạch, Thiết kế (ASSUMPTIONS.md)
├── docker-compose.yml           # Khởi tạo PostgreSQL 16
├── .env.example                 # Mẫu cấu hình môi trường chuẩn
├── package.json
└── pnpm-workspace.yaml
```

---

## 🚀 Hướng dẫn cài đặt & Khởi chạy

### 1. Yêu cầu môi trường
- **Node.js**: Phiên bản 18.x trở lên (khuyên dùng Node 20 LTS)
- **pnpm**: Phiên bản 8.x hoặc 9.x (`npm install -g pnpm`)
- **Docker** & **Docker Compose**: Để chạy PostgreSQL cục bộ

### 2. Thiết lập mã nguồn & Biến môi trường
```bash
# Clone repository
git clone https://github.com/Bynta123/DoAnTotNghiep.git
cd DoAnTotNghiep

# Tạo file môi trường từ file mẫu
cp .env.example .env
```

Kiểm tra và điều chỉnh các thông số trong `.env` (nếu cần):
```ini
API_PORT=3001
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=amthuc
POSTGRES_PASSWORD=amthuc_pass
POSTGRES_DB=amthuc_db
JWT_ACCESS_SECRET=your_jwt_secret_key_here
JWT_REFRESH_SECRET=your_jwt_refresh_secret_here
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=http://localhost:3001
RESTAURANT_LAT=10.0452
RESTAURANT_LNG=105.7469
DELIVERY_RADIUS_KM=5
NOMINATIM_USER_AGENT=HuongQueAmThucMienTay/1.0 (contact@huongque.vn)
```

### 3. Cài đặt thư viện dependencies
```bash
pnpm install
```

### 4. Khởi chạy Database & Migration
```bash
# Khởi động PostgreSQL qua Docker
docker-compose up -d

# Chạy migration tạo cấu trúc bảng dữ liệu
pnpm --filter api migration:run

# Nạp dữ liệu mẫu ban đầu (seed món ăn, danh mục, tài khoản demo)
pnpm --filter api seed
```

### 5. Khởi động hệ thống
```bash
# Khởi chạy đồng thời cả Frontend (port 3000) và Backend (port 3001)
pnpm dev
```

Sau khi khởi chạy thành công:
- **Giao diện Web (Khách hàng & Bán lẻ)**: [http://localhost:3000](http://localhost:3000)
- **Bảng Quản Trị (Admin Dashboard)**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **Màn hình Bếp (KDS Realtime)**: [http://localhost:3000/admin/kitchen](http://localhost:3000/admin/kitchen)
- **Giao diện Giao Hàng (Shipper)**: [http://localhost:3000/shipper](http://localhost:3000/shipper)
- **RESTful API Backend**: [http://localhost:3001](http://localhost:3001)

---

## 🔑 Tài khoản mẫu phục vụ thử nghiệm (Demo Accounts)

*(Mật khẩu mặc định cho tất cả các tài khoản demo là: `Admin@123` hoặc xem chi tiết trong file seed)*

| Vai trò | Email đăng nhập | Quyền hạn truy cập |
|---|---|---|
| **Admin** | `admin@huongque.vn` | Toàn quyền quản trị hệ thống, báo cáo, thực đơn, kho, nhân viên |
| **Đầu bếp** | `kitchen@huongque.vn` | Truy cập màn hình KDS Bếp, xem và nhận món cần chế biến |
| **Thu ngân** | `cashier@huongque.vn` | Xác nhận đơn, đối soát VietQR/tiền mặt, in hóa đơn |
| **Shipper** | `shipper@huongque.vn` | Nhận đơn giao hàng, cập nhật lộ trình giao trong 5km |
| **Khách hàng** | `khachhang@huongque.vn` | Đặt món, giỏ hàng, tích điểm, đặt bàn online, đánh giá |

---

## 📜 Các lệnh thao tác thường dùng

```bash
# Kiểm tra định dạng mã nguồn & chạy kiểm thử
pnpm lint
pnpm format
pnpm --filter api test

# Build kiểm tra toàn dự án
pnpm --filter api build
pnpm --filter web build

# Quản lý Database Migration
pnpm --filter api migration:generate --name=TenMigrationMoi
pnpm --filter api migration:revert

# Dừng môi trường Docker
docker-compose down
```

---

## 📄 Bản quyền & Tác giả

- **Dự án**: Khóa luận tốt nghiệp chuyên ngành Công Nghệ Thông Tin.
- **Tác giả**: Đỗ Tiến Đạt
- **Repository**: [https://github.com/Bynta123/DoAnTotNghiep](https://github.com/Bynta123/DoAnTotNghiep)
- © 2026 Hương Quê – Ẩm Thực Miền Tây. Tất cả các quyền được bảo lưu.
