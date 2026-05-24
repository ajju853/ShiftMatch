export const API_CONFIG = {
    BASE_URL: __DEV__ 
        ? 'http://10.0.2.2:3000/api/v1'
        : 'https://api.shiftmatch.com/api/v1',
    TIMEOUT: 30000,
    RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000,
};

export const WS_CONFIG = {
    URL: __DEV__
        ? 'ws://10.0.2.2:3000/ws'
        : 'wss://api.shiftmatch.com/ws',
    RECONNECT_INTERVAL: 5000,
};
