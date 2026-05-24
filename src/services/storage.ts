import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_KEY = 'user_data';

export const saveToken = async (token: string, type: 'access' | 'refresh' = 'access'): Promise<void> => {
    const key = type === 'access' ? TOKEN_KEY : REFRESH_TOKEN_KEY;
    await Keychain.setGenericPassword(key, token);
};

export const getToken = async (type: 'access' | 'refresh' = 'access'): Promise<string | null> => {
    const key = type === 'access' ? TOKEN_KEY : REFRESH_TOKEN_KEY;
    const credentials = await Keychain.getGenericPassword();
    if (credentials && credentials.username === key) {
        return credentials.password;
    }
    return null;
};

export const clearToken = async (): Promise<void> => {
    await Keychain.resetGenericPassword();
};

export const saveUser = async (user: any): Promise<void> => {
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const getUser = async (): Promise<any | null> => {
    const userStr = await AsyncStorage.getItem(USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
};

export const clearUser = async (): Promise<void> => {
    await AsyncStorage.removeItem(USER_KEY);
};

export const clearAll = async (): Promise<void> => {
    await clearToken();
    await clearUser();
};
