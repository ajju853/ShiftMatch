import { WS_CONFIG } from '../constants/config';
import { getToken } from './storage';
import { Message } from '../types/api';

/**
 * Match chat ka real WebSocket (docs/API_CONTRACT.md):
 *   ws://host/ws/matches/{match_id}?token=<access_token>
 * Bhejo {"body": "hello"} — sab peers ko poora Message object milta hai.
 * Purana generic socket.io-style service hata diya; backend native WS hai.
 */

export interface MatchChatConnection {
  send: (body: string) => boolean;
  close: () => void;
}

export const connectMatchChat = async (
  matchId: string,
  onMessage: (message: Message) => void,
  onStatus?: (connected: boolean) => void,
): Promise<MatchChatConnection> => {
  const token = await getToken('access');
  let ws: WebSocket | null = null;
  let closedByUser = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    ws = new WebSocket(
      `${WS_CONFIG.BASE_URL}/ws/matches/${matchId}?token=${encodeURIComponent(token ?? '')}`,
    );
    ws.onopen = () => onStatus?.(true);
    ws.onmessage = event => {
      try {
        onMessage(JSON.parse(event.data as string) as Message);
      } catch {
        // Galat frame ignore karo, connection zinda rakho.
      }
    };
    ws.onclose = () => {
      onStatus?.(false);
      if (!closedByUser) {
        reconnectTimer = setTimeout(connect, WS_CONFIG.RECONNECT_INTERVAL);
      }
    };
    ws.onerror = () => {
      ws?.close();
    };
  };

  connect();

  return {
    send: (body: string): boolean => {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ body }));
        return true;
      }
      return false;
    },
    close: () => {
      closedByUser = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      ws?.close();
      ws = null;
    },
  };
};
