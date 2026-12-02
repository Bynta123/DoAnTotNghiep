export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface Region {
  id: string;
  name: string;
  description: string | null;
}

export interface DishImage {
  id: string;
  url: string;
  isPrimary: boolean;
}

export interface DishPublicIngredient {
  name: string;
  qtyPerDish: number;
  unit: string;
}

export interface Dish {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  spicyLevel: number;
  tasteTags: string;
  isAvailable: boolean;
  isActive: boolean;
  soldCount: number;
  category?: Category;
  region?: Region | null;
  images?: DishImage[];
  ingredients?: DishPublicIngredient[];
}

export interface PaginatedDishes {
  items: Dish[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type DishSortBy = 'newest' | 'price_asc' | 'price_desc' | 'popular';

export interface DishQueryParams {
  q?: string;
  categoryId?: string;
  regionId?: string;
  minPrice?: number;
  maxPrice?: number;
  taste?: string;
  spicyLevel?: number;
  sortBy?: DishSortBy;
  page?: number;
  limit?: number;
}
