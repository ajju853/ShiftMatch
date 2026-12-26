import api from './client';
import { Message } from '../types/api';

export const chatApi = {
  /** Purane messages, time order me. Sirf matched pair ke liye khulta hai. */
  messages: async (matchId: string, limit = 200): Promise<Message[]> => {
    const { data } = await api.get<Message[]>(`/matches/${matchId}/messages`, {
      params: { limit },
    });
    return data;
  },

  send: async (matchId: string, body: string, clientMsgId?: string): Promise<Message> => {
    const { data } = await api.post<Message>(`/matches/${matchId}/messages`, {
      body,
      ...(clientMsgId ? { client_msg_id: clientMsgId } : {}),
    });
    return data;
  },

  markRead: async (matchId: string): Promise<number> => {
    const { data } = await api.post<{ marked_read: number }>(
      `/matches/${matchId}/messages/read`,
    );
    return data.marked_read;
  },

  unreadCount: async (matchId: string): Promise<number> => {
    const { data } = await api.get<{ match_id: string; unread_count: number }>(
      `/matches/${matchId}/messages/unread-count`,
    );
    return data.unread_count;
  },
};
