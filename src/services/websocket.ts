import { WS_CONFIG } from '../constants/config';
import { getToken } from './storage';

type EventHandler = (data: any) => void;

class WebSocketService {
    private ws: WebSocket | null = null;
    private handlers: Map<string, EventHandler[]> = new Map();
    private reconnectTimer: NodeJS.Timeout | null = null;
    private isConnecting = false;

    async connect() {
        if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) {
            return;
        }
        this.isConnecting = true;
        const token = await getToken();

        return new Promise((resolve, reject) => {
            this.ws = new WebSocket(`${WS_CONFIG.URL}?token=${token}`);

            this.ws.onopen = () => {
                console.log('WebSocket connected');
                this.isConnecting = false;
                if (this.reconnectTimer) {
                    clearTimeout(this.reconnectTimer);
                    this.reconnectTimer = null;
                }
                resolve(true);
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleEvent(data);
                } catch (error) {
                    console.error('Failed to parse WebSocket message:', error);
                }
            };

            this.ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.isConnecting = false;
                reject(error);
            };

            this.ws.onclose = () => {
                console.log('WebSocket disconnected, reconnecting...');
                this.isConnecting = false;
                this.scheduleReconnect();
            };
        });
    }

    private scheduleReconnect() {
        if (this.reconnectTimer) return;
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect().catch(console.error);
        }, WS_CONFIG.RECONNECT_INTERVAL);
    }

    private handleEvent(event: { event: string; data: any }) {
        const handlers = this.handlers.get(event.event);
        if (handlers) {
            handlers.forEach(handler => handler(event.data));
        }
    }

    on(event: string, handler: EventHandler) {
        if (!this.handlers.has(event)) {
            this.handlers.set(event, []);
        }
        this.handlers.get(event)!.push(handler);
    }

    off(event: string, handler: EventHandler) {
        const handlers = this.handlers.get(event);
        if (handlers) {
            const index = handlers.indexOf(handler);
            if (index !== -1) handlers.splice(index, 1);
        }
    }

    send(event: string, data: any) {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ event, data }));
        } else {
            console.warn('WebSocket not connected');
        }
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
    }
}

export const wsService = new WebSocketService();
