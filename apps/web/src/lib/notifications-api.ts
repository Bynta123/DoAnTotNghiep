import { fetchApi } from './api-client';

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  data: AppNotification[];
  total: number;
  unreadCount: number;
  page: number;
  limit: number;
}

export async function fetchNotifications(
  page = 1,
  limit = 15,
): Promise<NotificationsResponse> {
  return fetchApi<NotificationsResponse>(
    `/notifications?page=${page}&limit=${limit}`,
  );
}

export async function markNotificationRead(id: string): Promise<AppNotification> {
  return fetchApi<AppNotification>(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export async function markAllNotificationsRead(): Promise<{ success: boolean }> {
  return fetchApi<{ success: boolean }>('/notifications/read-all', {
    method: 'PATCH',
  });
}
