import 'reflect-metadata';
import * as argon2 from 'argon2';
import { AppDataSource } from './data-source';
import { slugify } from '../common/utils/slugify.util';
import { Category } from '../modules/categories/entities/category.entity';
import { Dish } from '../modules/menu/entities/dish.entity';
import { DishImage } from '../modules/menu/entities/dish-image.entity';
import { Region } from '../modules/menu/entities/region.entity';
import { User } from '../modules/users/entities/user.entity';
import { Address } from '../modules/users/entities/address.entity';
import { UserRole } from '../modules/users/enums/user-role.enum';
import { DiningTable, TableStatus } from '../modules/tables/dining-table.entity';
import { MembershipTier } from '../modules/loyalty/membership-tier.entity';
import { LoyaltyAccount } from '../modules/loyalty/loyalty-account.entity';
import { Ingredient } from '../modules/inventory/ingredient.entity';
import { DishIngredient } from '../modules/inventory/dish-ingredient.entity';
import { DEFAULT_DISH_RECIPES } from '../modules/inventory/default-dish-recipes';

async function seed() {
  console.log('🌱 Đang khởi tạo kết nối database để seed dữ liệu...');
  await AppDataSource.initialize();

  try {
    const userRepository = AppDataSource.getRepository(User);
    const addressRepository = AppDataSource.getRepository(Address);

    // Seed mật khẩu mặc định (mã hóa argon2)
    const defaultPassword = await argon2.hash('123456');

    // 1. Danh sách tài khoản mặc định đại diện cho các vai trò RBAC
    const usersSeedData = [
      {
        email: 'admin@mientay.vn',
        fullName: 'Quản Trị Viên (Admin)',
        phone: '0901111111',
        role: UserRole.ADMIN,
        passwordHash: defaultPassword,
      },
      {
        email: 'cashier@mientay.vn',
        fullName: 'Thu Ngân 01 (Cashier)',
        phone: '0902222222',
        role: UserRole.CASHIER,
        passwordHash: defaultPassword,
      },
      {
        email: 'kitchen@mientay.vn',
        fullName: 'Bếp Trưởng (Kitchen)',
        phone: '0903333333',
        role: UserRole.KITCHEN,
        passwordHash: defaultPassword,
      },
      {
        email: 'shipper@mientay.vn',
        fullName: 'Tài Xế Giao Hàng (Shipper)',
        phone: '0904444444',
        role: UserRole.SHIPPER,
        passwordHash: defaultPassword,
      },
      {
        email: 'khachhang@gmail.com',
        fullName: 'Nguyễn Văn Nam (Khách)',
        phone: '0905555555',
        role: UserRole.CUSTOMER,
        passwordHash: defaultPassword,
      },
    ];

    console.log('👤 Đang tạo tài khoản mẫu...');
    for (const userData of usersSeedData) {
      const existing = await userRepository.findOne({
        where: { email: userData.email },
      });

      if (!existing) {
        const user = userRepository.create(userData);
        const saved = await userRepository.save(user);

        // Nếu là khách hàng, tạo sẵn một địa chỉ mẫu tại Miền Tây (Cần Thơ)
        if (saved.role === UserRole.CUSTOMER) {
          const address = addressRepository.create({
            userId: saved.id,
            label: 'Nhà riêng',
            fullAddress: '123 Đường 30 Tháng 4, Phường Hưng Lợi, Quận Ninh Kiều, Cần Thơ',
            lat: 10.0278,
            lng: 105.7725,
            isDefault: true,
          });
          await addressRepository.save(address);
        }
        console.log(`  + Đã tạo: ${userData.email} (${userData.role})`);
      } else {
        console.log(`  = Đã tồn tại: ${userData.email}`);
      }
    }

    await seedMenuData();
    await seedDiningTables();
    await seedMembershipTiers();
    await seedIngredients();
    await seedDishIngredients();

    console.log('✅ Hoàn thành seed toàn bộ dữ liệu mẫu (thực đơn, công thức, bàn, loyalty, kho)!');
  } catch (error) {
    console.error('❌ Lỗi khi seed dữ liệu:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

async function seedMenuData() {
  const categoryRepo = AppDataSource.getRepository(Category);
  const regionRepo = AppDataSource.getRepository(Region);
  const dishRepo = AppDataSource.getRepository(Dish);
  const dishImageRepo = AppDataSource.getRepository(DishImage);

  const SITE_BANNER_IMAGES = {
    heroBanner:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796123065/amthuc/dishes/hero-restaurant.jpg',
    storyImage:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117100/amthuc/dishes/mekong-floating-market.jpg',
  };
  console.log(`🖼️  Banner trang chủ (Cloudinary): ${SITE_BANNER_IMAGES.heroBanner}`);

  const DISH_IMAGE_URLS: Record<string, string> = {
    'bun-mam-can-tho':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117091/amthuc/dishes/bun-mam-can-tho.jpg',
    'lau-mam-bac-lieu':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117099/amthuc/dishes/lau-mam-bac-lieu.jpg',
    'banh-xeo-mien-tay':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117090/amthuc/dishes/banh-xeo-mien-tay.jpg',
    'ca-loc-nuong-trui':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117093/amthuc/dishes/ca-loc-nuong-trui.jpg',
    'bun-nuoc-leo-soc-trang':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117092/amthuc/dishes/bun-nuoc-leo-soc-trang.jpg',
    'goi-sau-dai':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117095/amthuc/dishes/goi-sau-dai.jpg',
    'che-buoi':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117094/amthuc/dishes/che-buoi.jpg',
    'nuoc-mia-sa':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117101/amthuc/dishes/nuoc-mia-sa.jpg',
    'lau-ca-linh-bong-dien-dien':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117098/amthuc/dishes/lau-ca-linh-bong-dien-dien.jpg',
    'banh-tet-la-cam':
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117089/amthuc/dishes/banh-tet-la-cam.jpg',
  };

  const categoriesSeed = [
    { name: 'Món nước', slug: 'mon-nuoc', sortOrder: 1 },
    { name: 'Món chính', slug: 'mon-chinh', sortOrder: 2 },
    { name: 'Lẩu & nướng', slug: 'lau-nuong', sortOrder: 3 },
    { name: 'Bánh & tráng miệng', slug: 'banh-trang-mieng', sortOrder: 4 },
    { name: 'Đồ uống', slug: 'do-uong', sortOrder: 5 },
  ];

  const regionsSeed = [
    {
      name: 'Cần Thơ',
      description: 'Tổ ấm ẩm thực sông nước giữa đồng bằng',
    },
    { name: 'An Giang', description: 'Đặc sản núi Sam, bún cá' },
    { name: 'Cà Mau', description: 'Mũi đất mặn, hải sản và ba khía' },
    { name: 'Sóc Trăng', description: 'Bún nước lèo, bánh pía' },
    { name: 'Bạc Liêu', description: 'Lẩu mắm, vị mặn đậm đà' },
  ];

  console.log('🍜 Đang seed danh mục & vùng miền...');
  const categoryBySlug = new Map<string, Category>();
  for (const row of categoriesSeed) {
    let cat = await categoryRepo.findOne({ where: { slug: row.slug } });
    if (!cat) {
      cat = await categoryRepo.save(categoryRepo.create(row));
      console.log(`  + Danh mục: ${row.name}`);
    }
    categoryBySlug.set(row.slug, cat);
  }

  const regionByName = new Map<string, Region>();
  for (const row of regionsSeed) {
    let region = await regionRepo.findOne({ where: { name: row.name } });
    if (!region) {
      region = await regionRepo.save(regionRepo.create(row));
      console.log(`  + Vùng: ${row.name}`);
    }
    regionByName.set(row.name, region);
  }

  const dishesSeed: Array<{
    name: string;
    categorySlug: string;
    regionName: string;
    price: number;
    spicyLevel: number;
    tasteTags: string;
    description: string;
    soldCount: number;
  }> = [
    {
      name: 'Bún mắm Cần Thơ',
      categorySlug: 'mon-nuoc',
      regionName: 'Cần Thơ',
      price: 45000,
      spicyLevel: 2,
      tasteTags: 'man,dam_da,cay',
      description:
        'Nước lèo mắm cá linh nấu cùng tôm, mực, thịt ba chỉ và rau sống đặc trưng miền Tây.',
      soldCount: 320,
    },
    {
      name: 'Lẩu mắm Bạc Liêu',
      categorySlug: 'lau-nuong',
      regionName: 'Bạc Liêu',
      price: 289000,
      spicyLevel: 2,
      tasteTags: 'man,dam_da,cay',
      description:
        'Lẩu mắm chua cay ăn kèm cá basa, ba khía, bông điên điển và bún tươi.',
      soldCount: 180,
    },
    {
      name: 'Bánh xèo miền Tây',
      categorySlug: 'mon-chinh',
      regionName: 'Cần Thơ',
      price: 35000,
      spicyLevel: 1,
      tasteTags: 'beo,man',
      description: 'Bánh xèo giòn rụm nhân tôm thịt, cuốn rau sống chấm mắm nêm.',
      soldCount: 410,
    },
    {
      name: 'Cá lóc nướng trui',
      categorySlug: 'mon-chinh',
      regionName: 'An Giang',
      price: 120000,
      spicyLevel: 1,
      tasteTags: 'man,ngot',
      description: 'Cá lóc đồng nướng trui bọc bẹ chuối, ăn kèm muối ớt chanh.',
      soldCount: 95,
    },
    {
      name: 'Bún nước lèo Sóc Trăng',
      categorySlug: 'mon-nuoc',
      regionName: 'Sóc Trăng',
      price: 40000,
      spicyLevel: 1,
      tasteTags: 'ngot,man',
      description: 'Nước dùng ngọt từ xương, topping chả cá và tôm khô.',
      soldCount: 210,
    },
    {
      name: 'Gỏi sầu đài',
      categorySlug: 'mon-chinh',
      regionName: 'Cà Mau',
      price: 65000,
      spicyLevel: 2,
      tasteTags: 'chua,cay,man',
      description: 'Gỏi sầu đài chua cay, giòn sần sật, ăn kèm bánh tráng.',
      soldCount: 75,
    },
    {
      name: 'Chè bưởi',
      categorySlug: 'banh-trang-mieng',
      regionName: 'Cần Thơ',
      price: 25000,
      spicyLevel: 0,
      tasteTags: 'ngot,beo',
      description: 'Chè bưởi nước cốt dừa, cùi bưởi rim ngọt.',
      soldCount: 260,
    },
    {
      name: 'Nước mía sả',
      categorySlug: 'do-uong',
      regionName: 'Cần Thơ',
      price: 15000,
      spicyLevel: 0,
      tasteTags: 'ngot',
      description: 'Nước mía ép tươi, thêm sả thơm mát.',
      soldCount: 500,
    },
    {
      name: 'Lẩu cá linh bông điên điển',
      categorySlug: 'lau-nuong',
      regionName: 'An Giang',
      price: 249000,
      spicyLevel: 1,
      tasteTags: 'ngot,man',
      description: 'Món lẩu mùa nước nổi: cá linh tươi và bông điên điển vàng.',
      soldCount: 130,
    },
    {
      name: 'Bánh tét lá cẩm',
      categorySlug: 'banh-trang-mieng',
      regionName: 'Sóc Trăng',
      price: 30000,
      spicyLevel: 0,
      tasteTags: 'ngot,beo',
      description: 'Bánh tét lá cẩm nhân đậu xanh, dẻo thơm mùi nếp.',
      soldCount: 140,
    },
  ];

  console.log('🥘 Đang seed món ăn & hình ảnh...');
  for (const row of dishesSeed) {
    const slug = slugify(row.name);
    let dish = await dishRepo.findOne({ where: { slug } });

    if (!dish) {
      const category = categoryBySlug.get(row.categorySlug);
      const region = regionByName.get(row.regionName);
      if (!category) {
        continue;
      }

      dish = await dishRepo.save(
        dishRepo.create({
          name: row.name,
          slug,
          categoryId: category.id,
          regionId: region?.id ?? null,
          price: row.price,
          spicyLevel: row.spicyLevel,
          tasteTags: row.tasteTags,
          description: row.description,
          isAvailable: true,
          isActive: true,
          soldCount: row.soldCount,
        }),
      );
      console.log(`  + Món: ${row.name}`);
    }

    const imageUrl = DISH_IMAGE_URLS[slug];
    if (imageUrl) {
      const existingImg = await dishImageRepo.findOne({
        where: { dishId: dish.id, isPrimary: true },
      });
      if (!existingImg) {
        await dishImageRepo.save(
          dishImageRepo.create({
            dishId: dish.id,
            url: imageUrl,
            isPrimary: true,
          }),
        );
        console.log(`    + Ảnh chính: ${slug}`);
      } else if (existingImg.url !== imageUrl) {
        existingImg.url = imageUrl;
        await dishImageRepo.save(existingImg);
        console.log(`    ~ Cập nhật ảnh chính: ${slug}`);
      }
    }
  }
}

async function seedDiningTables() {
  const tableRepo = AppDataSource.getRepository(DiningTable);
  const tables = [
    { code: 'B01', capacity: 4 },
    { code: 'B02', capacity: 4 },
    { code: 'B03', capacity: 6 },
    { code: 'VIP1', capacity: 8 },
  ];

  console.log('🪑 Đang seed bàn ăn...');
  for (const row of tables) {
    const existing = await tableRepo.findOne({ where: { code: row.code } });
    if (!existing) {
      await tableRepo.save(
        tableRepo.create({
          ...row,
          status: TableStatus.AVAILABLE,
        }),
      );
      console.log(`  + Bàn ${row.code}`);
    }
  }
}

async function seedMembershipTiers() {
  const tierRepo = AppDataSource.getRepository(MembershipTier);
  // Đồng bộ theo docs/ASSUMPTIONS.md: 1 điểm / 1.000đ ở hạng Đồng; 100 điểm = 1.000đ giảm giá
  const tiers = [
    { name: 'Đồng', minPoints: 0, earnRate: 0.001 },
    { name: 'Bạc', minPoints: 5000, earnRate: 0.0015 },
    { name: 'Vàng', minPoints: 15000, earnRate: 0.002 },
    { name: 'Kim Cương', minPoints: 50000, earnRate: 0.003 },
  ];

  console.log('🎖️ Đang seed các hạng thành viên...');
  for (const t of tiers) {
    const existing = await tierRepo.findOne({ where: { name: t.name } });
    if (!existing) {
      await tierRepo.save(tierRepo.create(t));
      console.log(`  + Hạng: ${t.name}`);
    } else if (
      Number(existing.earnRate) !== t.earnRate ||
      Number(existing.minPoints) !== t.minPoints
    ) {
      existing.minPoints = t.minPoints;
      existing.earnRate = t.earnRate;
      await tierRepo.save(existing);
      console.log(`  ~ Đồng bộ hạng: ${t.name} (minPoints=${t.minPoints}, earnRate=${t.earnRate})`);
    }
  }
}

async function seedIngredients() {
  const ingRepo = AppDataSource.getRepository(Ingredient);
  const items = [
    { name: 'Cá lóc đồng', unit: 'kg', stockQty: 25.5, lowStockThreshold: 5.0 },
    { name: 'Rau đắng đất', unit: 'kg', stockQty: 12.0, lowStockThreshold: 3.0 },
    { name: 'Mắm cá linh', unit: 'hũ', stockQty: 30.0, lowStockThreshold: 5.0 },
    { name: 'Bông điên điển', unit: 'kg', stockQty: 8.0, lowStockThreshold: 2.0 },
    { name: 'Tôm sú Cà Mau', unit: 'kg', stockQty: 18.0, lowStockThreshold: 4.0 },
    { name: 'Nước mắm Phú Quốc', unit: 'lít', stockQty: 40.0, lowStockThreshold: 10.0 },
    { name: 'Gạo nàng thơm', unit: 'kg', stockQty: 150.0, lowStockThreshold: 30.0 },
    { name: 'Sả băm', unit: 'kg', stockQty: 6.0, lowStockThreshold: 2.0 },
    { name: 'Đường thốt nốt', unit: 'kg', stockQty: 20.0, lowStockThreshold: 5.0 },
  ];

  console.log('🌾 Đang seed nguyên liệu kho...');
  for (const item of items) {
    const existing = await ingRepo.findOne({ where: { name: item.name } });
    if (!existing) {
      await ingRepo.save(ingRepo.create(item));
      console.log(`  + Nguyên liệu: ${item.name} (${item.stockQty} ${item.unit})`);
    }
  }
}

async function seedDishIngredients() {
  const dishRepo = AppDataSource.getRepository(Dish);
  const ingRepo = AppDataSource.getRepository(Ingredient);
  const dishIngRepo = AppDataSource.getRepository(DishIngredient);

  const dishes = await dishRepo.find();
  const ingredients = await ingRepo.find();
  const dishBySlug = new Map(dishes.map((d) => [d.slug, d]));
  const ingByName = new Map(
    ingredients.map((i) => [i.name.trim().toLowerCase(), i]),
  );

  console.log('📜 Đang seed công thức định lượng món ăn (dish_ingredients)...');
  let added = 0;
  for (const [slug, recipeItems] of Object.entries(DEFAULT_DISH_RECIPES)) {
    const dish = dishBySlug.get(slug);
    if (!dish) continue;

    for (const item of recipeItems) {
      const ing = ingByName.get(item.ingredientName.trim().toLowerCase());
      if (!ing) continue;

      const existing = await dishIngRepo.findOne({
        where: { dishId: dish.id, ingredientId: ing.id },
      });
      if (!existing) {
        await dishIngRepo.save(
          dishIngRepo.create({
            dishId: dish.id,
            ingredientId: ing.id,
            qtyPerDish: item.qtyPerDish,
          }),
        );
        added += 1;
      }
    }
  }
  console.log(`  + Đã nạp ${added} định lượng nguyên liệu mới cho các món ăn.`);
}

seed();
