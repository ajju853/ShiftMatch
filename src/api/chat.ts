import api from './client';
import { Message } from '../types/api';

export const chatApi = {
  /** Purane messages, time order me. Sirf matched pair ke liye khulta hai. */
  messages: async (matchId: string): Promise<Message[]> => {
    const { data } = await api.get<Message[]>(`/matches/${matchId}/messages`);
    return data;
  },

  send: async (matchId: string, body: string): Promise<Message> => {
    const { data } = await api.post<Message>(`/matches/${matchId}/messages`, {
      body,
    });
    return data;
  },
};
