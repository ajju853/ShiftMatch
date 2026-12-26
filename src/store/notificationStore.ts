import { create } from 'zustand';
import { notificationsApi } from '../api/notifications';

interface NotificationState {
  unreadCount: number;
  refreshUnread: () => Promise<void>;
  setUnread: (count: number) => void;
  decrement: (by?: number) => void;
}

/** Bell badge state; refreshed on shell mount, focus-ish intervals and
 *  after mark-read actions. Failures are silent (badge is non-critical). */
export const useNotificationStore = create<NotificationState>((set, get) => ({
  unreadCount: 0,
  refreshUnread: async () => {
    try {
      const count = await notificationsApi.unreadCount();
      set({ unreadCount: count });
    } catch {
      // Badge refresh fail hona user ko pareshan nahi karna chahiye.
    }
  },
  setUnread: count => set({ unreadCount: Math.max(0, count) }),
  decrement: (by = 1) => set({ unreadCount: Math.max(0, get().unreadCount - by) }),
}));
