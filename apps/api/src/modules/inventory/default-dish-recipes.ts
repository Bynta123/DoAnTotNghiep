export interface DefaultDishRecipeItem {
  ingredientName: string;
  qtyPerDish: number;
}

/**
 * Công thức định lượng nguyên liệu mặc định cho 10 món ăn đặc sản mẫu.
 * Dùng chung cho script seed.ts và cơ chế khởi tạo an toàn OnModuleInit
 * (chỉ nạp khi bảng dish_ingredients còn trống).
 */
export const DEFAULT_DISH_RECIPES: Record<string, DefaultDishRecipeItem[]> = {
  'bun-mam-can-tho': [
    { ingredientName: 'Mắm cá linh', qtyPerDish: 0.1 },
    { ingredientName: 'Tôm sú Cà Mau', qtyPerDish: 0.15 },
    { ingredientName: 'Rau đắng đất', qtyPerDish: 0.1 },
    { ingredientName: 'Sả băm', qtyPerDish: 0.05 },
  ],
  'lau-mam-bac-lieu': [
    { ingredientName: 'Mắm cá linh', qtyPerDish: 0.25 },
    { ingredientName: 'Cá lóc đồng', qtyPerDish: 0.4 },
    { ingredientName: 'Tôm sú Cà Mau', qtyPerDish: 0.3 },
    { ingredientName: 'Bông điên điển', qtyPerDish: 0.2 },
    { ingredientName: 'Sả băm', qtyPerDish: 0.1 },
  ],
  'banh-xeo-mien-tay': [
    { ingredientName: 'Tôm sú Cà Mau', qtyPerDish: 0.1 },
    { ingredientName: 'Gạo nàng thơm', qtyPerDish: 0.15 },
    { ingredientName: 'Nước mắm Phú Quốc', qtyPerDish: 0.05 },
  ],
  'ca-loc-nuong-trui': [
    { ingredientName: 'Cá lóc đồng', qtyPerDish: 0.6 },
    { ingredientName: 'Sả băm', qtyPerDish: 0.05 },
    { ingredientName: 'Nước mắm Phú Quốc', qtyPerDish: 0.05 },
  ],
  'bun-nuoc-leo-soc-trang': [
    { ingredientName: 'Cá lóc đồng', qtyPerDish: 0.2 },
    { ingredientName: 'Tôm sú Cà Mau', qtyPerDish: 0.1 },
    { ingredientName: 'Sả băm', qtyPerDish: 0.05 },
  ],
  'goi-sau-dai': [
    { ingredientName: 'Tôm sú Cà Mau', qtyPerDish: 0.15 },
    { ingredientName: 'Nước mắm Phú Quốc', qtyPerDish: 0.05 },
    { ingredientName: 'Đường thốt nốt', qtyPerDish: 0.05 },
  ],
  'che-buoi': [
    { ingredientName: 'Đường thốt nốt', qtyPerDish: 0.1 },
  ],
  'nuoc-mia-sa': [
    { ingredientName: 'Sả băm', qtyPerDish: 0.03 },
    { ingredientName: 'Đường thốt nốt', qtyPerDish: 0.05 },
  ],
  'lau-ca-linh-bong-dien-dien': [
    { ingredientName: 'Bông điên điển', qtyPerDish: 0.3 },
    { ingredientName: 'Rau đắng đất', qtyPerDish: 0.2 },
    { ingredientName: 'Nước mắm Phú Quốc', qtyPerDish: 0.1 },
    { ingredientName: 'Sả băm', qtyPerDish: 0.05 },
  ],
  'banh-tet-la-cam': [
    { ingredientName: 'Gạo nàng thơm', qtyPerDish: 0.3 },
    { ingredientName: 'Đường thốt nốt', qtyPerDish: 0.08 },
  ],
};
