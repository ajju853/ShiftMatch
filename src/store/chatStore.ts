import { create } from 'zustand';
import { chatApi } from '../api/chat';
import { matchesApi } from '../api/matches';
import { apiErrorMessage } from '../api/client';
import {
  ChatConnectionStatus,
  connectMatchChat,
  MatchChatConnection,
} from '../services/websocket';
import { Match, Message } from '../types/api';
import { useAuthStore } from './authStore';
import { CHAT_OPEN_STATUSES } from '../utils/status';

/**
 * Chat rooms = wo matches jahan chat khul sakta hai
 * (matched / confirmed / attended). Counterpart naam/photo/unread ab
 * MatchOut se seedha aata hai.
 */
export interface ChatRoom {
  matchId: string;
  /** Counterpart user id (report/block ke liye). */
  otherUserId: string;
  otherName: string;
  otherPhotoUrl: string | null;
  shiftTitle: string;
  status: Match['status'];
  unreadCount: number;
}

export interface PendingMessage {
  clientMsgId: string;
  body: string;
  state: 'sending' | 'failed';
}

interface ChatState {
  rooms: ChatRoom[];
  messages: Record<string, Message[]>;
  pending: Record<string, PendingMessage[]>;
  connectionStatus: ChatConnectionStatus;
  isLoading: boolean;
  error: string | null;
  fetchRooms: () => Promise<void>;
  openChat: (matchId: string) => Promise<void>;
  closeChat: () => void;
  sendMessage: (
    matchId: string,
    body: string,
    myId: string,
    existingClientMsgId?: string,
  ) => Promise<void>;
  retryMessage: (matchId: string, clientMsgId: string, myId: string) => Promise<void>;
}

let connection: MatchChatConnection | null = null;
let connectedMatchId: string | null = null;

const appendMessage = (
  messages: Record<string, Message[]>,
  message: Message,
): Record<string, Message[]> => {
  const existing = messages[message.match_id] || [];
  if (existing.some(m => m.id === message.id)) {
    return messages;
  }
  return { ...messages, [message.match_id]: [...existing, message] };
};

const dropPending = (
  pending: Record<string, PendingMessage[]>,
  matchId: string,
  clientMsgId: string | null,
): Record<string, PendingMessage[]> => {
  if (!clientMsgId) {
    return pending;
  }
  const list = pending[matchId] || [];
  return { ...pending, [matchId]: list.filter(p => p.clientMsgId !== clientMsgId) };
};

export const useChatStore = create<ChatState>((set, get) => ({
  rooms: [],
  messages: {},
  pending: {},
  connectionStatus: 'closed',
  isLoading: false,
  error: null,

  fetchRooms: async () => {
    set({ isLoading: true, error: null });
    try {
      const { items } = await matchesApi.mine({ limit: 200 });
      const rooms: ChatRoom[] = items
        .filter(m => CHAT_OPEN_STATUSES.includes(m.status))
        .map(m => ({
          matchId: m.id,
          otherUserId:
            useAuthStore.getState().user?.id === m.worker_id ? m.employer_id : m.worker_id,
          otherName:
            m.counterpart_business_name || m.counterpart_name || 'ShiftMatch user',
          otherPhotoUrl: m.counterpart_photo_url,
          shiftTitle: m.shift?.title || 'Shift',
          status: m.status,
          unreadCount: m.unread_count,
        }))
        .sort((a, b) => b.unreadCount - a.unreadCount);
      set({ rooms });
    } catch (error) {
      set({ error: apiErrorMessage(error) });
    } finally {
      set({ isLoading: false });
    }
  },

  openChat: async (matchId: string) => {
    const history = await chatApi.messages(matchId);
    set(state => ({
      // BH-33: merge, don't replace — WS messages that arrived during the
      // history fetch were being wiped.
      messages: {
        ...state.messages,
        [matchId]: [
          ...history,
          ...(state.messages[matchId] || []).filter(
            m => !history.some(h => h.id === m.id),
          ),
        ].sort((a, b) =>
          a.created_at === b.created_at
            ? a.id < b.id
              ? -1
              : 1
            : a.created_at < b.created_at
              ? -1
              : 1,
        ),
      },
      rooms: state.rooms.map(r =>
        r.matchId === matchId ? { ...r, unreadCount: 0 } : r,
      ),
    }));
    // Read receipts: counterpart ke messages read mark karo (best effort).
    chatApi.markRead(matchId).catch(() => undefined);
    if (connectedMatchId !== matchId || get().connectionStatus === 'closed') {
      connection?.close();
      connectedMatchId = matchId;
      connection = await connectMatchChat(
        matchId,
        message => {
          set(state => ({
            messages: appendMessage(state.messages, message),
            pending: dropPending(state.pending, matchId, message.client_msg_id),
          }));
          chatApi.markRead(matchId).catch(() => undefined);
        },
        status => set({ connectionStatus: status }),
      );
    }
  },

  closeChat: () => {
    connection?.close();
    connection = null;
    connectedMatchId = null;
    set({ connectionStatus: 'closed' });
  },

  sendMessage: async (matchId, body, _myId, existingClientMsgId) => {
    // BH-33: retry MUST reuse the original client_msg_id, else a message
    // that actually reached the server is duplicated on retry.
    const clientMsgId =
      existingClientMsgId ??
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    set(state => ({
      pending: {
        ...state.pending,
        [matchId]: [
          ...(state.pending[matchId] || []),
          { clientMsgId, body, state: 'sending' as const },
        ],
      },
    }));
    try {
      if (connectedMatchId === matchId && connection?.send(body, clientMsgId)) {
        // WS echo se asal message aayega aur pending hat jayega. Echo na aaye
        // to kuch der baad REST history se reconcile karte hain.
        setTimeout(() => {
          const still = (get().pending[matchId] || []).some(
            p => p.clientMsgId === clientMsgId,
          );
          if (still) {
            chatApi
              .messages(matchId)
              .then(history =>
                set(state => ({
                  messages: { ...state.messages, [matchId]: history },
                  // BH-33: only drop pending if the server actually has it;
                  // otherwise mark failed (was silently vanishing).
                  pending: history.some(m => m.client_msg_id === clientMsgId)
                    ? dropPending(state.pending, matchId, clientMsgId)
                    : {
                        ...state.pending,
                        [matchId]: (state.pending[matchId] || []).map(p =>
                          p.clientMsgId === clientMsgId
                            ? { ...p, state: 'failed' as const }
                            : p,
                        ),
                      },
                })),
              )
              .catch(() => undefined);
          }
        }, 4000);
        return;
      }
      const message = await chatApi.send(matchId, body, clientMsgId);
      set(state => ({
        messages: appendMessage(state.messages, message),
        pending: dropPending(state.pending, matchId, clientMsgId),
      }));
    } catch (error) {
      set(state => ({
        pending: {
          ...state.pending,
          [matchId]: (state.pending[matchId] || []).map(p =>
            p.clientMsgId === clientMsgId ? { ...p, state: 'failed' as const } : p,
          ),
        },
      }));
      throw error;
    }
  },

  retryMessage: async (matchId: string, clientMsgId: string, myId: string) => {
    const item = (get().pending[matchId] || []).find(p => p.clientMsgId === clientMsgId);
    if (!item) {
      return;
    }
    set(state => ({
      pending: {
        ...state.pending,
        [matchId]: (state.pending[matchId] || []).filter(p => p.clientMsgId !== clientMsgId),
      },
    }));
    await get().sendMessage(matchId, item.body, myId, clientMsgId);
  },
}));
