import { fetchApi } from './api-client';
import type {
  Category,
  Dish,
  DishQueryParams,
  PaginatedDishes,
  Region,
} from './menu-types';

function buildQuery(params: DishQueryParams): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== null) {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchCategories(): Promise<Category[]> {
  return fetchApi<Category[]>('/categories');
}

export async function fetchRegions(): Promise<Region[]> {
  return fetchApi<Region[]>('/regions');
}

export async function fetchDishes(
  params: DishQueryParams = {},
): Promise<PaginatedDishes> {
  return fetchApi<PaginatedDishes>(`/dishes${buildQuery(params)}`);
}

export async function fetchDishBySlug(slug: string): Promise<Dish> {
  return fetchApi<Dish>(`/dishes/slug/${encodeURIComponent(slug)}`);
}

export async function fetchRecommendations(userId?: string): Promise<Dish[]> {
  const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
  return fetchApi<Dish[]>(`/recommendations${query}`);
}

export async function fetchRelatedDishes(dishId: string): Promise<Dish[]> {
  return fetchApi<Dish[]>(`/dishes/${encodeURIComponent(dishId)}/related`);
}

