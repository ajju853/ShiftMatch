import { create } from 'zustand';
import { chatApi } from '../api/chat';
import { matchesApi } from '../api/matches';
import { apiErrorMessage } from '../api/client';
import {
  connectMatchChat,
  MatchChatConnection,
} from '../services/websocket';
import { Match, Message } from '../types/api';

/**
 * Chat rooms = wo matches jahan chat khul sakta hai
 * (matched / confirmed / attended). Alag chat-room API nahi hai backend me.
 */
export interface ChatRoom {
  matchId: string;
  otherName: string;
  shiftTitle: string;
  status: Match['status'];
}

const CHAT_OPEN_STATUSES: Match['status'][] = [
  'matched',
  'confirmed',
  'attended',
];

interface ChatState {
  rooms: ChatRoom[];
  messages: Record<string, Message[]>;
  isLoading: boolean;
  error: string | null;
  fetchRooms: (myRole: 'worker' | 'employer') => Promise<void>;
  openChat: (matchId: string) => Promise<void>;
  closeChat: () => void;
  sendMessage: (matchId: string, body: string) => Promise<void>;
}

let connection: MatchChatConnection | null = null;
let connectedMatchId: string | null = null;

const appendMessage = (
  messages: Record<string, Message[]>,
  message: Message,
): Record<string, Message[]> => {
  const existing = messages[message.match_id] || [];
  if (existing.some(m => m.id === message.id)) {
    return messages; // WS echo / REST dono se aaya to duplicate nahi.
  }
  return { ...messages, [message.match_id]: [...existing, message] };
};

export const useChatStore = create<ChatState>(set => ({
  rooms: [],
  messages: {},
  isLoading: false,
  error: null,

  fetchRooms: async (myRole: 'worker' | 'employer') => {
    set({ isLoading: true, error: null });
    try {
      const matches = await matchesApi.mine();
      const rooms: ChatRoom[] = matches
        .filter(m => CHAT_OPEN_STATUSES.includes(m.status))
        .map(m => ({
          matchId: m.id,
          // MatchOut me doosri party ka naam nahi aata; worker ko business
          // naam shift se milta hai, employer ko worker ka naam candidate
          // list me milta hai — yahan shift title hi pehchan hai.
          otherName:
            myRole === 'worker'
              ? m.shift?.employer_business_name || 'Employer'
              : 'Worker',
          shiftTitle: m.shift?.title || 'Shift',
          status: m.status,
        }));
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
      messages: { ...state.messages, [matchId]: history },
    }));
    if (connectedMatchId !== matchId) {
      connection?.close();
      connectedMatchId = matchId;
      connection = await connectMatchChat(matchId, message => {
        set(state => ({ messages: appendMessage(state.messages, message) }));
      });
    }
  },

  closeChat: () => {
    connection?.close();
    connection = null;
    connectedMatchId = null;
  },

  sendMessage: async (matchId: string, body: string) => {
    // WS khula hai to usi se bhejo (echo se message list me aayega),
    // warna REST — dono hi DB me save karte hain.
    if (connectedMatchId === matchId && connection?.send(body)) {
      return;
    }
    const message = await chatApi.send(matchId, body);
    set(state => ({ messages: appendMessage(state.messages, message) }));
  },
}));
