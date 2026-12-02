# ERD – Website quản lý cửa hàng ẩm thực miền Tây

Quy ước: khóa chính `id` (uuid); mọi bảng có `created_at`, `updated_at`; tiền lưu kiểu `numeric(12,0)` (VND); trạng thái dùng enum.

```mermaid
erDiagram
    USERS ||--o{ ADDRESSES : has
    USERS ||--o{ ORDERS : places
    USERS ||--o{ RESERVATIONS : books
    USERS ||--o{ REVIEWS : writes
    USERS ||--o| LOYALTY_ACCOUNTS : owns
    USERS ||--o{ NOTIFICATIONS : receives

    REGIONS ||--o{ DISHES : "specialty of"
    CATEGORIES ||--o{ DISHES : groups
    DISHES ||--o{ DISH_IMAGES : has
    DISHES ||--o{ DISH_INGREDIENTS : "recipe"
    INGREDIENTS ||--o{ DISH_INGREDIENTS : used_in
    INGREDIENTS ||--o{ STOCK_MOVEMENTS : tracked_by

    COMBOS ||--o{ COMBO_ITEMS : contains
    DISHES ||--o{ COMBO_ITEMS : included_in

    USERS ||--o| CARTS : has
    CARTS ||--o{ CART_ITEMS : contains
    DISHES ||--o{ CART_ITEMS : added
    COMBOS ||--o{ CART_ITEMS : added

    ORDERS ||--|{ ORDER_ITEMS : contains
    DISHES ||--o{ ORDER_ITEMS : ordered
    COMBOS ||--o{ ORDER_ITEMS : ordered
    ORDERS ||--o{ PAYMENTS : paid_by
    ORDERS ||--o| INVOICES : issues
    ORDERS ||--o| DELIVERIES : delivered_by
    USERS ||--o{ DELIVERIES : "shipper"
    ORDERS }o--o| DINING_TABLES : "dine-in at"
    ORDERS }o--o| PROMOTIONS : applies
    ORDERS ||--o{ ORDER_STATUS_LOGS : tracks

    DINING_TABLES ||--o{ RESERVATIONS : reserved
    LOYALTY_ACCOUNTS ||--o{ POINT_TRANSACTIONS : logs
    MEMBERSHIP_TIERS ||--o{ LOYALTY_ACCOUNTS : ranks
    ORDERS ||--o{ POINT_TRANSACTIONS : earns
    DISHES ||--o{ REVIEWS : rated
    ORDERS ||--o{ REVIEWS : verifies

    USERS {
        uuid id PK
        string email UK
        string phone
        string password_hash
        string full_name
        enum role "CUSTOMER|ADMIN|CASHIER|KITCHEN|SHIPPER"
        bool is_active
        string refresh_token_hash
    }
    ADDRESSES {
        uuid id PK
        uuid user_id FK
        string label
        string full_address
        double lat
        double lng
        bool is_default
    }
    REGIONS {
        uuid id PK
        string name "VD: Cần Thơ, Cà Mau"
        string description
    }
    CATEGORIES {
        uuid id PK
        string name
        string slug UK
        int sort_order
    }
    DISHES {
        uuid id PK
        uuid category_id FK
        uuid region_id FK "nullable"
        string name
        string slug UK
        text description
        numeric price
        int spicy_level "0-3"
        string taste_tags "chua,ngot,man..."
        bool is_available
        bool is_active
        int sold_count
    }
    DISH_IMAGES {
        uuid id PK
        uuid dish_id FK
        string url
        bool is_primary
    }
    COMBOS {
        uuid id PK
        string name
        numeric price
        bool is_active
    }
    COMBO_ITEMS {
        uuid id PK
        uuid combo_id FK
        uuid dish_id FK
        int quantity
    }
    PROMOTIONS {
        uuid id PK
        string code UK
        enum type "PERCENT|FIXED"
        numeric value
        numeric min_order_value
        numeric max_discount
        timestamp starts_at
        timestamp ends_at
        int usage_limit
        int used_count
    }
    CARTS {
        uuid id PK
        uuid user_id FK
    }
    CART_ITEMS {
        uuid id PK
        uuid cart_id FK
        uuid dish_id FK "nullable"
        uuid combo_id FK "nullable"
        int quantity
        string note "ít cay, không rau"
    }
    DINING_TABLES {
        uuid id PK
        string code UK
        int capacity
        enum status "AVAILABLE|OCCUPIED|RESERVED"
    }
    ORDERS {
        uuid id PK
        string order_code UK
        uuid customer_id FK "nullable (khách vãng lai)"
        uuid table_id FK "nullable"
        uuid promotion_id FK "nullable"
        enum fulfillment "DELIVERY|PICKUP|DINE_IN"
        enum status "PENDING|CONFIRMED|PREPARING|READY|DELIVERING|COMPLETED|CANCELLED"
        numeric subtotal
        numeric discount_amount
        numeric points_discount
        numeric shipping_fee
        numeric total
        int points_used
        string delivery_address
        double delivery_lat
        double delivery_lng
        numeric distance_km
        text note
    }
    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid dish_id FK "nullable"
        uuid combo_id FK "nullable"
        string name_snapshot
        numeric unit_price_snapshot
        int quantity
        string note
        enum kitchen_status "WAITING|COOKING|DONE"
    }
    ORDER_STATUS_LOGS {
        uuid id PK
        uuid order_id FK
        enum status
        uuid changed_by FK
        timestamp changed_at
    }
    PAYMENTS {
        uuid id PK
        uuid order_id FK
        enum method "COD|VIETQR"
        enum status "PENDING|PAID|FAILED|REFUNDED"
        numeric amount
        string transfer_ref
        timestamp paid_at
        uuid confirmed_by FK
    }
    INVOICES {
        uuid id PK
        uuid order_id FK UK
        string invoice_no UK
        timestamp issued_at
        string pdf_url
    }
    DELIVERIES {
        uuid id PK
        uuid order_id FK UK
        uuid shipper_id FK
        enum status "ASSIGNED|DELIVERING|DELIVERED|FAILED"
        string fail_reason
        timestamp assigned_at
        timestamp delivered_at
    }
    RESERVATIONS {
        uuid id PK
        uuid customer_id FK
        uuid table_id FK "gán khi xác nhận"
        timestamp reserved_at
        int party_size
        enum status "PENDING|CONFIRMED|CANCELLED|COMPLETED"
        string note
    }
    INGREDIENTS {
        uuid id PK
        string name
        string unit "kg, lít, cái"
        numeric stock_qty
        numeric low_stock_threshold
    }
    DISH_INGREDIENTS {
        uuid id PK
        uuid dish_id FK
        uuid ingredient_id FK
        numeric qty_per_dish
    }
    STOCK_MOVEMENTS {
        uuid id PK
        uuid ingredient_id FK
        enum type "IMPORT|ORDER_DEDUCT|ADJUST|WASTE"
        numeric qty_change
        uuid order_id FK "nullable"
        uuid created_by FK
    }
    MEMBERSHIP_TIERS {
        uuid id PK
        string name "Đồng|Bạc|Vàng"
        int min_points
        numeric earn_rate
    }
    LOYALTY_ACCOUNTS {
        uuid id PK
        uuid user_id FK UK
        uuid tier_id FK
        int points_balance
        int lifetime_points
    }
    POINT_TRANSACTIONS {
        uuid id PK
        uuid account_id FK
        uuid order_id FK "nullable"
        enum type "EARN|REDEEM|ADJUST"
        int points
    }
    REVIEWS {
        uuid id PK
        uuid user_id FK
        uuid dish_id FK "nullable"
        uuid order_id FK "nullable"
        int rating "1-5"
        text comment
        enum status "VISIBLE|HIDDEN|PENDING"
        text admin_reply
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        string title
        text body
        bool is_read
    }
```

## Ràng buộc & index quan trọng

| Vấn đề | Cách xử lý |
|---|---|
| Giá món đổi sau khi đặt | `order_items` lưu `name_snapshot`, `unit_price_snapshot` |
| Tồn kho không âm | `CHECK (stock_qty >= 0)`; trừ kho trong **transaction** khi đơn chuyển sang CONFIRMED; ghi `stock_movements` |
| Điểm thưởng không âm / không cộng trùng | `CHECK (points_balance >= 0)`; unique `(order_id, type)` trên `point_transactions` cho EARN |
| Mỗi dòng giỏ/đơn là món HOẶC combo | `CHECK ((dish_id IS NULL) <> (combo_id IS NULL))` |
| Một đơn chỉ có 1 giao hàng / 1 hóa đơn | UNIQUE `deliveries.order_id`, `invoices.order_id` |
| Một khách chỉ 1 đánh giá cho mỗi món/đơn | UNIQUE `(user_id, order_id, dish_id)` |
| Đặt bàn không trùng giờ | Kiểm tra trùng khung giờ theo `table_id` trong transaction (mặc định mỗi lượt 2 giờ) |
| Truy xuất nhanh | Index: `orders(customer_id, created_at)`, `orders(status)`, `order_items(order_id)`, `dishes(category_id)`, `dishes(region_id)`, `reservations(table_id, reserved_at)`, `reviews(dish_id)` |
| Giao trong 5km | `orders.distance_km <= 5` kiểm tra ở service (cấu hình bán kính trong `.env`) |
