import { Platform } from 'react-native';

/**
 * Backend base URL.
 *
 * Local dev me backend `backend/` folder se chalta hai:
 *   cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000
 *
 * - Web / iOS simulator: http://localhost:8000
 * - Android emulator:    http://10.0.2.2:8000  (emulator ke liye host machine)
 * - Asli phone (same Wi-Fi): apne computer ka LAN IP lagao, jaise
 *   http://192.168.1.10:8000 — aur backend ko --host 0.0.0.0 se chalao.
 *
 * Production URL deploy ke time yahan badlo.
 */
const DEV_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';

export const API_CONFIG = {
  BASE_URL: __DEV__ ? DEV_BASE_URL : 'https://api.shiftmatch.com',
  TIMEOUT: 30000,
};

export const WS_CONFIG = {
  /** ws://host — match chat ke liye /ws/matches/{id}?token=... judta hai. */
  BASE_URL: API_CONFIG.BASE_URL.replace(/^http/, 'ws'),
  RECONNECT_INTERVAL: 5000,
};

/**
 * DEV_AUTO_LOGIN: true karne par __DEV__ me bina OTP login ke seedha worker
 * tabs khul jaate hain (purana bypass). Default OFF hai — asli flow test
 * karna hai to ise false hi rakho. Production build me ye kabhi kaam nahi
 * karta kyunki __DEV__ false hota hai.
 */
export const DEV_AUTO_LOGIN = false;
