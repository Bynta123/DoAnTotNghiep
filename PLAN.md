# PLAN – Website quản lý cửa hàng ẩm thực miền Tây

Thời gian: **10/10/2026 → 10/12/2026** (~8 tuần), làm một mình.
Stack: Next.js + Tailwind | NestJS + Socket.IO | PostgreSQL + TypeORM | JWT + RBAC.

## Mức ưu tiên
- **P0 (bắt buộc, làm trước):** Auth/RBAC, Thực đơn, Đơn hàng, KDS realtime, Thanh toán.
- **P1:** Giao hàng 5km, Đặt bàn, Kho, Tích điểm, Thống kê.
- **P2 (cắt trước nếu trễ):** Đánh giá, Gợi ý món.

## Lịch theo tuần

| Tuần | Ngày | Phase | Kết quả cần có |
|---|---|---|---|
| 1 | 10–16/10 | 0 Khởi tạo + 1 Auth/RBAC | Monorepo chạy, DB + migration, đăng nhập JWT, guard theo vai trò |
| 2 | 17–23/10 | 2 Thực đơn | CRUD danh mục/món/vùng/combo/khuyến mãi; trang thực đơn có tìm kiếm, lọc |
| 3 | 24–30/10 | 3 Giỏ hàng + Đơn hàng | Giỏ hàng, đặt đơn 3 hình thức, trạng thái đơn, trang theo dõi đơn |
| 4 | 31/10–6/11 | 4 KDS realtime + 5 Thanh toán | Bếp nhận đơn tức thì, đổi trạng thái; COD + VietQR + hóa đơn PDF |
| 5 | 7–13/11 | 6 Giao hàng 5km + 7 Đặt bàn | Tính khoảng cách/phí ship, phân công shipper; đặt bàn + kiểm tra bàn trống |
| 6 | 14–20/11 | 8 Kho + 9 Tích điểm | Công thức món, trừ kho, cảnh báo; cộng/đổi điểm, hạng thành viên |
| 7 | 21–27/11 | 10 Đánh giá + 11 Gợi ý + 12 Thống kê | Đánh giá/kiểm duyệt, gợi ý món, dashboard báo cáo |
| 8 | 28/11–4/12 | 13 Hoàn thiện | Test, sửa lỗi, seed demo, UI miền Tây, deploy thử |
| Dự phòng | 5–10/12 | Báo cáo, slide, đĩa CD/DVD | Nộp đúng hạn |

> Viết báo cáo song song từ tuần 3: sau mỗi phase, chụp màn hình + vẽ sơ đồ (use case, activity, sequence, class) cho phase đó.

## Chi tiết từng phase

### Phase 0 – Khởi tạo
- Monorepo pnpm: `apps/web`, `apps/api`; ESLint/Prettier; docker-compose PostgreSQL; TypeORM DataSource + migrations (`synchronize: false`); `.env.example`; `/health`.
- Các module rỗng theo danh sách chức năng; `AGENTS.md`.

### Phase 1 – Auth + RBAC
- Entity: `users`, `addresses`.
- API: `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `PATCH /auth/change-password`; `GET/PATCH /users/me`; `CRUD /users/me/addresses`; `CRUD /staff` (ADMIN).
- `JwtAuthGuard`, `RolesGuard`, decorator `@Roles()`.

### Phase 2 – Thực đơn
- Entity: `categories`, `regions`, `dishes`, `dish_images`, `combos`, `combo_items`, `promotions`.
- API: `GET /dishes?category=&region=&q=&minPrice=&maxPrice=&taste=&page=`; `GET /dishes/:slug`; `CRUD /admin/dishes|categories|regions|combos|promotions`; `PATCH /admin/dishes/:id/availability`; `POST /promotions/validate`.
- Upload ảnh (lưu local `/uploads`).

### Phase 3 – Giỏ hàng + Đơn hàng
- Entity: `carts`, `cart_items`, `orders`, `order_items`, `order_status_logs`, `dining_tables`.
- API: `GET/POST/PATCH/DELETE /cart/items`; `POST /orders` (tính subtotal, giảm giá, điểm, phí ship); `GET /orders/my`; `GET /orders/:id`; `PATCH /orders/:id/status`; `POST /orders/:id/cancel`; `GET /admin/orders`.
- Máy trạng thái đơn: PENDING → CONFIRMED → PREPARING → READY → (DELIVERING) → COMPLETED / CANCELLED.

### Phase 4 – KDS realtime
- Socket.IO gateway có xác thực JWT, phòng (room): `kitchen`, `staff`, `user:{id}`.
- Sự kiện: `order.created` → bếp; `order.item.status` / `order.status` → khách + nhân viên; `inventory.low` → admin.
- Trang `/kitchen`: cột Chờ / Đang làm / Hoàn tất, âm báo đơn mới.
- API: `PATCH /kitchen/items/:id/status`.

### Phase 5 – Thanh toán
- Entity: `payments`, `invoices`.
- COD: thu ngân xác nhận đã nhận tiền. VietQR: sinh ảnh QR từ ngân hàng + số tài khoản + số tiền + nội dung = mã đơn; thu ngân/admin bấm xác nhận đã nhận chuyển khoản.
- API: `POST /payments`, `PATCH /payments/:id/confirm`, `GET /orders/:id/invoice` (PDF).

### Phase 6 – Giao hàng 5km
- Entity: `deliveries`. Cấu hình vị trí quán, bán kính 5km, bảng phí theo mốc km.
- Khoảng cách: bắt đầu bằng Haversine (đường chim bay) cho đơn giản; nếu còn thời gian nâng cấp dịch vụ đường đi thật.
- API: `POST /delivery/quote` (địa chỉ → khoảng cách + phí hoặc từ chối >5km); `POST /delivery/:orderId/assign`; `PATCH /delivery/:id/status`; `GET /shipper/my-deliveries`.

### Phase 7 – Đặt bàn
- Entity: `reservations` (dùng `dining_tables`).
- API: `GET /tables/availability?at=&partySize=`; `POST /reservations`; `GET /reservations/my`; `PATCH /admin/reservations/:id/confirm|cancel`.

### Phase 8 – Kho
- Entity: `ingredients`, `dish_ingredients`, `stock_movements`.
- Trừ kho trong transaction khi đơn được xác nhận; hết nguyên liệu → tự đánh dấu món hết hàng; cảnh báo dưới ngưỡng.
- API: `CRUD /admin/ingredients`; `POST /admin/ingredients/:id/import`; `GET /admin/stock-movements`; `GET /admin/ingredients/low`.

### Phase 9 – Tích điểm
- Entity: `loyalty_accounts`, `membership_tiers`, `point_transactions`.
- Đơn COMPLETED → cộng điểm (idempotent); đổi điểm khi đặt đơn; tự nâng hạng.
- API: `GET /loyalty/me`, `GET /loyalty/history`, `GET /admin/loyalty/stats`.

### Phase 10 – Đánh giá
- Entity: `reviews`. Chỉ khách đã hoàn tất đơn mới được đánh giá.
- API: `POST /reviews`, `GET /dishes/:id/reviews`, `PATCH /admin/reviews/:id/moderate`, `POST /admin/reviews/:id/reply`.

### Phase 11 – Gợi ý món
- Không dùng ML. Ba nguồn: (1) bán chạy (`sold_count`), (2) mua cùng nhau (đếm đồng xuất hiện trong `order_items`), (3) lịch sử/khẩu vị của khách (món + `taste_tags` đã đặt nhiều). Trộn điểm có trọng số.
- API: `GET /recommendations?userId=` , `GET /dishes/:id/related`.

### Phase 12 – Thống kê
- API: `GET /admin/reports/revenue?from=&to=&group=day|month`, `/top-dishes`, `/orders-by-fulfillment`, `/loyalty`, `/invoices`.
- Dashboard biểu đồ (Recharts hoặc Chart.js).

### Phase 13 – Hoàn thiện
- Test (service chính + e2e luồng đặt hàng), seed dữ liệu demo đẹp, responsive, tối ưu truy vấn, README, kịch bản demo.

## Rủi ro
| Rủi ro | Cách giảm |
|---|---|
| Realtime/KDS phức tạp | Làm sớm (tuần 4), demo được trước các tính năng phụ |
| VietQR tự động đối soát cần API ngân hàng | Dùng xác nhận thủ công bởi thu ngân, ghi rõ trong báo cáo |
| Tính đường đi thật tốn công | Haversine trước, nâng cấp sau |
| Trễ tiến độ | Cắt P2 (Đánh giá, Gợi ý) giữ phần lõi vững |
