# ASSUMPTIONS.md – Các giả định và quyết định thiết kế

Các quyết định được thực hiện dựa trên hiểu biết của team khi ERD/PLAN không đặc tả rõ.
Nếu cần thay đổi, hãy cập nhật file này và tạo migration tương ứng.

---

## Số điện thoại người dùng là duy nhất

**Giả định**: Số điện thoại là duy nhất, chuẩn hóa về `0xxxxxxxxx`; số trùng trong dữ liệu cũ được giữ cho tài khoản tạo sớm nhất.

**Lý do**: Hệ thống hỗ trợ đăng nhập và quên mật khẩu bằng số điện thoại (`AuthService.findUserByIdentifier`). Nếu nhiều tài khoản dùng chung số điện thoại, việc tra cứu sẽ nhập nhằng.

**Cách thực hiện**:
- Chuẩn hóa qua `normalizePhone` (`apps/api/src/common/utils/phone.util.ts`): bỏ khoảng trắng và `- ( ) .`, chuyển `+84xxxxxxxxx` và `84xxxxxxxxx` (từ 11 ký tự) về `0xxxxxxxxx`, chuỗi rỗng thành `NULL`.
- Migration `1796300000000-UniqueUserPhone.ts` chuẩn hóa dữ liệu cũ, đặt `phone = NULL` cho các tài khoản trùng tạo sau (`ROW_NUMBER() OVER (PARTITION BY phone ORDER BY created_at ASC, id ASC)`) và tạo partial unique index `IDX_users_phone` trên `users(phone) WHERE phone IS NOT NULL`.
- Kiểm tra trùng trả về HTTP 409 (`Số điện thoại đã được sử dụng`) tại `AuthService.register`, `UsersService.updateProfile`, `StaffService.create` và `StaffService.update`.

---

## Thanh toán VietQR

**Giả định**: Xác nhận chuyển khoản bằng tay bởi thu ngân/admin.

**Lý do**: API ngân hàng VN (webhook đối soát tự động) yêu cầu tài khoản doanh nghiệp,
hợp đồng với ngân hàng, và mất nhiều thời gian tích hợp. Với phạm vi khóa luận,
xác nhận thủ công là đủ và thực tế.

**Cách thực hiện**: Sinh ảnh QR bằng VietQR template (URL công khai, không cần API key).
Thu ngân click "Xác nhận đã nhận tiền" sau khi kiểm tra app ngân hàng.

---

## Tính khoảng cách giao hàng

**Giả định**: Dùng công thức Haversine (đường chim bay), không phải đường thực tế.

**Lý do**: Google Maps Distance Matrix API tốn phí, phức tạp hơn cần thiết cho khóa luận.
Haversine đủ chính xác để validate bán kính 5km (sai số ~10-15% có thể chấp nhận được).

**Cài đặt bán kính**: biến môi trường `DELIVERY_RADIUS_KM=5`.

---

## Geocoding (chuyển địa chỉ → tọa độ)

**Giả định**: Dùng Nominatim (OpenStreetMap) qua backend endpoint `GET/POST /api/delivery/geocode`, hoàn toàn miễn phí.

**Lý do**: Google Geocoding API tốn phí. Nominatim phù hợp địa chỉ Việt Nam (`countrycodes=vn`), tuy nhiên rate limit thấp (1 req/s). Backend giới hạn tốc độ 1 req/s, truyền header `User-Agent` theo biến `NOMINATIM_USER_AGENT` và cache kết quả trong bộ nhớ (TTL 15 phút).

**Ghi chú**: Nếu địa chỉ không tìm được tọa độ hoặc mất mạng, giao diện `/profile` và `/cart` cho phép lấy GPS trình duyệt, dùng tọa độ mẫu Ninh Kiều hoặc nhập tay `lat`/`lng`.

---

## Trừ kho và hoàn kho tự động theo công thức

**Giả định**: Trừ kho (`ORDER_DEDUCT`) được thực hiện trong cùng database transaction khi đơn hàng chuyển sang trạng thái `CONFIRMED` (thay vì lúc tạo đơn `PENDING`).

**Lý do**: Tránh giữ/khóa nguyên liệu đối với các đơn khách đặt nhầm rồi hủy ngay lúc `PENDING`; phù hợp quy trình vận hành thực tế (thu ngân duyệt đơn → trừ kho → bếp chế biến).

**Cơ chế an toàn**:
- **Idempotent**: Kiểm tra `stock_movements` theo `(order_id, type = ORDER_DEDUCT)` trước khi trừ; nếu thiếu nguyên liệu sẽ throw lỗi rõ ràng và rollback toàn bộ transaction.
- **Hoàn kho khi hủy**: Khi đơn đã trừ kho bị hủy (hoặc giao thất bại), hoàn lại đúng số lượng đã trừ với movement loại `ADJUST` tối đa 1 lần (idempotent).
- **Cảnh báo tồn kho thấp**: Sau khi transaction commit, nếu tồn kho còn lại `<= low_stock_threshold`, phát sự kiện Socket.IO `inventory.low` tới phòng `admin` và lưu bản ghi `notifications` cho tài khoản `ADMIN`.

---

## Hóa đơn PDF tiếng Việt

**Giả định**: Sinh hóa đơn PDF động bằng thư viện `pdfkit` với bộ font `Roboto-Regular.ttf` và `Roboto-Bold.ttf` nhúng sẵn trong `apps/api/src/assets/fonts/` (copy vào `dist/assets/fonts/` khi build).

**Endpoint**: `GET /api/orders/:id/invoice` mặc định trả về file `application/pdf` (`Content-Disposition: attachment`); giữ nguyên định dạng JSON qua query `?format=json` để tương thích với modal xem trước hóa đơn trên web.

---

## Đánh giá cửa hàng song song đánh giá món

**Giả định**: Mở rộng bảng `reviews` bằng migration mới (`1796300000000-AddReviewTargetForStoreReviews.ts`) thêm enum `review_target_enum ('DISH' | 'STORE')` và cột `target`, giữ `dish_id` nullable và bổ sung partial unique index `UQ_reviews_user_order_store` để mỗi khách chỉ đánh giá cửa hàng tối đa 1 lần mỗi đơn `COMPLETED`.

**Lý do**: Ít phá vỡ nhất so với việc tách bảng mới; tái sử dụng toàn bộ quy trình kiểm duyệt (`PENDING → VISIBLE/HIDDEN`) và phản hồi từ admin.

---

## Thời lượng đặt bàn

**Giả định**: Mỗi lượt đặt bàn kéo dài **2 giờ** (mặc định).

**Lý do**: ERD không đặc tả. 2 giờ là phổ biến ở nhà hàng VN.

**Kiểm tra trùng**: Trong `ReservationsService`, khi đặt bàn tại giờ T,
kiểm tra không có đặt bàn nào ở cùng bàn trong khoảng `[T-2h, T+2h)`.

---

## Cộng điểm thưởng & Đồng bộ tỷ lệ quy đổi

**Giả định**: Tỷ lệ cơ bản ở hạng Đồng là **1 điểm = 1.000 VND** chi tiêu (`earn_rate = 0.001`). Hạng cao hơn có `earn_rate` cao hơn.

**Ví dụ**: Đơn 100.000đ, hạng Đồng (`earn_rate = 0.001`) → `floor(100.000 × 0.001) = 100 điểm`.

**Đổi điểm**: **100 điểm = 1.000đ giảm giá** (tức **1 điểm = 10đ**, tương đương hoàn 1% cho hạng Đồng, 1.5% Bạc, 2% Vàng, 3% Kim Cương). Quyết định này đồng bộ giữa `seed.ts`, `loyalty.service.ts` (`POINT_VALUE_VND = 10`, `DEFAULT_EARN_RATE = 0.001`), `orders.service.ts` và giao diện `/loyalty`, `/cart`.

---

## Hạng thành viên (seed mặc định)

| Hạng | `min_points` | `earn_rate` |
|---|---|---|
| Đồng | 0 | 0.001 (1đ/1.000đ) |
| Bạc | 5.000 | 0.0015 |
| Vàng | 15.000 | 0.002 |
| Kim Cương | 50.000 | 0.003 |

---

## Upload ảnh

**Giả định**: Lưu local tại `apps/api/uploads/`, phục vụ qua static endpoint.

**Lý do**: S3/Cloudinary phức tạp và tốn phí cho demo. Có thể nâng cấp sau.

---

## Gợi ý món (Phase 11)

**Không dùng ML**. Ba nguồn trộn có trọng số:
1. `sold_count` (bán chạy) – trọng số 0.4
2. Co-occurrence trong `order_items` (thường mua cùng nhau) – trọng số 0.4
3. `taste_tags` khớp với lịch sử khách – trọng số 0.2

---

## ERD – Các điểm cần lưu ý

### ✅ Không có vấn đề
- Tất cả bảng tuân theo quy ước: `id` (uuid), `created_at`, `updated_at`
- CHECK constraints quan trọng đã được implement trong migration

### ⚠️ Đề xuất bổ sung (không tự sửa ERD)

1. **`combos` thiếu `description`**: Có thể muốn hiển thị mô tả combo cho khách.
   → **Đề xuất**: thêm `description text nullable` vào bảng `combos` ở migration tiếp theo nếu cần.

2. **`dishes.taste_tags` lưu CSV**: Khó query/filter. Có thể đổi sang `jsonb array` sau.
   → **Quyết định hiện tại**: giữ CSV string như ERD, filter bằng `LIKE` hoặc `ANY` trong service.

3. **`orders` không có `cancelled_by`**: Không biết ai hủy đơn.
   → **Quyết định**: dùng `order_status_logs` để trace. `changed_by` trong log sẽ cho biết ai hủy.

4. **`notifications` không có `type`**: Khó phân loại thông báo.
   → **Đề xuất**: thêm `type enum` ở Phase 4 khi làm KDS. Ghi vào migration mới.

5. **`point_transactions` không có `description`**: Khó hiển thị lịch sử điểm cho khách.
   → **Đề xuất**: thêm `description varchar nullable`.
