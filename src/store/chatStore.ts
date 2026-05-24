import { create } from 'zustand';

export interface Message {
    id: string;
    chatRoomId: string;
    senderId: string;
    content: string;
    isRead: boolean;
    createdAt: string;
}

export interface ChatRoom {
    id: string;
    matchId: string;
    otherUser: { id: string; name: string; avatar?: string };
    shiftTitle: string;
    lastMessage?: { content: string; createdAt: string; senderId: string; isRead: boolean };
    unreadCount: number;
    updatedAt: string;
}

interface ChatState {
    chatRooms: ChatRoom[];
    messages: Record<string, Message[]>;
    isLoading: boolean;
    fetchChatRooms: () => Promise<void>;
    fetchMessages: (chatRoomId: string) => Promise<void>;
    sendMessage: (chatRoomId: string, content: string) => Promise<void>;
    markAsRead: (chatRoomId: string) => Promise<void>;
    addMessage: (chatRoomId: string, message: Message) => void;
}

const MOCK_CHAT_ROOMS: ChatRoom[] = [
    {
        id: 'chat1', matchId: 'match1',
        otherUser: { id: 'emp1', name: 'Morning Brew Cafe' },
        shiftTitle: 'Morning Barista Needed',
        lastMessage: { content: 'See you Monday at 7am!', createdAt: new Date(Date.now() - 1800000).toISOString(), senderId: 'emp1', isRead: false },
        unreadCount: 1, updatedAt: new Date(Date.now() - 1800000).toISOString(),
    },
];

const MOCK_MESSAGES: Record<string, Message[]> = {
    chat1: [
        { id: 'msg1', chatRoomId: 'chat1', senderId: 'emp1', content: 'Hi! When can you start?', isRead: true, createdAt: new Date(Date.now() - 7200000).toISOString() },
        { id: 'msg2', chatRoomId: 'chat1', senderId: 'worker1', content: 'I can start Monday morning!', isRead: true, createdAt: new Date(Date.now() - 7000000).toISOString() },
        { id: 'msg3', chatRoomId: 'chat1', senderId: 'emp1', content: 'Perfect! See you Monday at 7am!', isRead: false, createdAt: new Date(Date.now() - 1800000).toISOString() },
    ],
};

export const useChatStore = create<ChatState>((set, get) => ({
    chatRooms: [],
    messages: {},
    isLoading: false,

    fetchChatRooms: async () => {
        set({ isLoading: true });
        try {
            set({ chatRooms: MOCK_CHAT_ROOMS });
        } catch (error) {
            console.error('Failed to fetch chat rooms:', error);
        } finally {
            set({ isLoading: false });
        }
    },

    fetchMessages: async (chatRoomId: string) => {
        try {
            set({ messages: { ...get().messages, [chatRoomId]: MOCK_MESSAGES[chatRoomId] || [] } });
        } catch (error) {
            console.error('Failed to fetch messages:', error);
        }
    },

    sendMessage: async (chatRoomId: string, content: string) => {
        const newMessage: Message = {
            id: Date.now().toString(), chatRoomId, senderId: 'worker1',
            content, isRead: false, createdAt: new Date().toISOString(),
        };
        set((state) => ({
            messages: { ...state.messages, [chatRoomId]: [...(state.messages[chatRoomId] || []), newMessage] },
        }));
    },

    markAsRead: async (chatRoomId: string) => {
        set((state) => ({
            chatRooms: state.chatRooms.map(room =>
                room.id === chatRoomId ? { ...room, unreadCount: 0 } : room
            ),
            messages: {
                ...state.messages,
                [chatRoomId]: state.messages[chatRoomId]?.map(msg =>
                    msg.senderId !== 'worker1' ? { ...msg, isRead: true } : msg
                ) || [],
            },
        }));
    },

    addMessage: (chatRoomId: string, message: Message) => {
        set((state) => ({
            messages: { ...state.messages, [chatRoomId]: [...(state.messages[chatRoomId] || []), message] },
        }));
    },
}));
