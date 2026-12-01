import { fetchApi } from './api-client';
import type { Dish } from './menu-types';

export interface CartComboLine {
  id: string;
  name: string;
  price: number;
}

export interface CartItemLine {
  id: string;
  quantity: number;
  note: string | null;
  dishId: string | null;
  comboId: string | null;
  dish?: Dish | null;
  combo?: CartComboLine | null;
}

export interface CartResponse {
  cartId: string;
  items: CartItemLine[];
  subtotal: number;
  itemCount: number;
}

export function notifyCartUpdated(itemCount?: number) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('cart:updated', { detail: { itemCount } }),
    );
  }
}

export async function fetchCart(): Promise<CartResponse> {
  return fetchApi<CartResponse>('/cart');
}

export async function addToCart(data: {
  dishId?: string;
  comboId?: string;
  quantity?: number;
  note?: string;
}): Promise<CartResponse> {
  const res = await fetchApi<CartResponse>('/cart/items', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  notifyCartUpdated(res?.itemCount);
  return res;
}

export async function updateCartItem(
  id: string,
  data: { quantity?: number; note?: string },
): Promise<CartResponse> {
  const res = await fetchApi<CartResponse>(`/cart/items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  notifyCartUpdated(res?.itemCount);
  return res;
}

export async function removeCartItem(id: string): Promise<CartResponse> {
  const res = await fetchApi<CartResponse>(`/cart/items/${id}`, {
    method: 'DELETE',
  });
  notifyCartUpdated(res?.itemCount);
  return res;
}
