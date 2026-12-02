import { fetchApi } from './api-client';

export type ReviewTarget = 'DISH' | 'STORE';

export interface ReviewItem {
  id: string;
  userId: string;
  orderId: string;
  target?: ReviewTarget;
  dishId?: string | null;
  rating: number;
  comment?: string | null;
  status: 'PENDING' | 'VISIBLE' | 'HIDDEN';
  adminReply?: string | null;
  createdAt: string;
  user?: {
    fullName: string;
    avatarUrl?: string;
  };
}

export interface StoreReviewsSummary {
  averageRating: number;
  totalReviews: number;
  items: ReviewItem[];
}

export interface CreateReviewInput {
  orderId: string;
  target?: ReviewTarget;
  dishId?: string;
  rating: number;
  comment?: string;
}

export async function fetchDishReviews(dishId: string): Promise<ReviewItem[]> {
  return fetchApi<ReviewItem[]>(`/reviews/dish/${dishId}`);
}

export async function fetchStoreReviews(limit = 6): Promise<StoreReviewsSummary> {
  return fetchApi<StoreReviewsSummary>(`/reviews/store?limit=${limit}`);
}

export async function submitReview(input: CreateReviewInput): Promise<ReviewItem> {
  return fetchApi<ReviewItem>('/reviews', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
