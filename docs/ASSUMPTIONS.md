# ASSUMPTIONS.md – Các giả định và quyết định thiết kế

Các quyết định được thực hiện dựa trên hiểu biết của team khi ERD/PLAN không đặc tả rõ.
Nếu cần thay đổi, hãy cập nhật file này và tạo migration tương ứng.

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

**Giả định**: Dùng Nominatim (OpenStreetMap), hoàn toàn miễn phí.

**Lý do**: Google Geocoding API tốn phí. Nominatim phù hợp địa chỉ Việt Nam, tuy nhiên
rate limit thấp (1 req/s). Trong môi trường dev có thể mock tọa độ.

**Ghi chú**: Nếu địa chỉ không tìm được tọa độ, frontend cho phép nhập thủ công.

---

## Thời lượng đặt bàn

**Giả định**: Mỗi lượt đặt bàn kéo dài **2 giờ** (mặc định).

**Lý do**: ERD không đặc tả. 2 giờ là phổ biến ở nhà hàng VN.

**Kiểm tra trùng**: Trong `ReservationsService`, khi đặt bàn tại giờ T,
kiểm tra không có đặt bàn nào ở cùng bàn trong khoảng `[T-2h, T+2h)`.

---

## Cộng điểm thưởng

**Giả định**: Tỷ lệ cơ bản: **1 điểm = 1.000 VND** thanh toán. Hạng cao hơn có `earn_rate` cao hơn.

**Ví dụ**: Đơn 100.000đ, hạng Đồng (`earn_rate=0.001`) → 100 điểm.

**Đổi điểm**: 100 điểm = 1.000đ giảm giá (tỷ lệ 1:1).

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
