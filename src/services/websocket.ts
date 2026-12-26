import { WS_CONFIG } from '../constants/config';
import { getToken } from './storage';
import { Message } from '../types/api';
import { isChatMessageFrame } from '../utils/chatFrame';

export { isChatMessageFrame };

/**
 * Match chat ka real WebSocket (docs/API_CONTRACT.md):
 *   ws://host/ws/matches/{match_id}?token=<access_token>
 * Bhejo {"body": "hello", "client_msg_id": "..."} — sab peers ko poora
 * Message object milta hai. Auto-reconnect with backoff; status callback se
 * UI "connecting / reconnecting / live" banner dikhata hai.
 */

export type ChatConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'closed';

export interface MatchChatConnection {
  send: (body: string, clientMsgId?: string) => boolean;
  close: () => void;
}

export const connectMatchChat = async (
  matchId: string,
  onMessage: (message: Message) => void,
  onStatus?: (status: ChatConnectionStatus) => void,
): Promise<MatchChatConnection> => {
  let ws: WebSocket | null = null;
  let closedByUser = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let attempts = 0;

  const connect = async () => {
    onStatus?.(attempts === 0 ? 'connecting' : 'reconnecting');
    // BH-32: fetch a FRESH access token on every (re)connect — the captured
    // token expired after 30 min and reconnect looped forever on 4401.
    const token = await getToken('access');
    if (closedByUser) {
      return;
    }
    ws = new WebSocket(
      `${WS_CONFIG.BASE_URL}/ws/matches/${matchId}?token=${encodeURIComponent(token ?? '')}`,
    );
    ws.onopen = () => {
      attempts = 0;
      onStatus?.('live');
    };
    ws.onmessage = event => {
      try {
        const parsed: unknown = JSON.parse(event.data as string);
        if (isChatMessageFrame(parsed)) {
          onMessage(parsed);
        }
        // Error/other frames ignored — never appended as messages (BH-32).
      } catch {
        // Galat frame ignore karo, connection zinda rakho.
      }
    };
    ws.onclose = event => {
      // BH-32: auth/forbidden closes are terminal — retrying with the same
      // credentials can never succeed and hammered the server forever.
      if (closedByUser || event.code === 4401 || event.code === 4403) {
        onStatus?.('closed');
        return;
      }
      attempts += 1;
      onStatus?.('reconnecting');
      const delay = Math.min(WS_CONFIG.RECONNECT_INTERVAL * attempts, 30000);
      reconnectTimer = setTimeout(connect, delay);
    };
    ws.onerror = () => {
      ws?.close();
    };
  };

  connect();

  return {
    send: (body: string, clientMsgId?: string): boolean => {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ body, client_msg_id: clientMsgId }));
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
