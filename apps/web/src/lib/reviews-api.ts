import { fetchApi } from './api-client';

export interface ReviewItem {
  id: string;
  userId: string;
  orderId: string;
  dishId?: string;
  rating: number;
  comment?: string;
  status: 'PENDING' | 'VISIBLE' | 'HIDDEN';
  adminReply?: string;
  createdAt: string;
  user?: {
    fullName: string;
    avatarUrl?: string;
  };
}

export interface CreateReviewInput {
  orderId: string;
  dishId?: string;
  rating: number;
  comment?: string;
}

export async function fetchDishReviews(dishId: string): Promise<ReviewItem[]> {
  return fetchApi<ReviewItem[]>(`/reviews/dish/${dishId}`);
}

export async function submitReview(input: CreateReviewInput): Promise<ReviewItem> {
  return fetchApi<ReviewItem>('/reviews', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
