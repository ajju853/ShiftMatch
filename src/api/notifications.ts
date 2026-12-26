import api, { toPage } from './client';
import { NotificationItem, NotificationPrefs, Page } from '../types/api';

export const notificationsApi = {
  list: async (params?: { limit?: number; offset?: number }): Promise<Page<NotificationItem>> => {
    const response = await api.get<NotificationItem[]>('/notifications', { params });
    return toPage(response);
  },

  unreadCount: async (): Promise<number> => {
    const { data } = await api.get<{ unread_count: number }>('/notifications/unread-count');
    return data.unread_count;
  },

  markRead: async (id: string): Promise<NotificationItem> => {
    const { data } = await api.post<NotificationItem>(`/notifications/${id}/read`);
    return data;
  },

  markAllRead: async (): Promise<number> => {
    const { data } = await api.post<{ marked_read: number }>('/notifications/read-all');
    return data.marked_read;
  },

  getPreferences: async (): Promise<NotificationPrefs> => {
    const { data } = await api.get<NotificationPrefs>('/notifications/preferences');
    return data;
  },

  patchPreferences: async (patch: Partial<NotificationPrefs>): Promise<NotificationPrefs> => {
    const { data } = await api.patch<NotificationPrefs>('/notifications/preferences', patch);
    return data;
  },
};
