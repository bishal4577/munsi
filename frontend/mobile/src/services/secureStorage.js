import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'munsi_access_token';
const REFRESH_KEY = 'munsi_refresh_token';
const THEME_KEY = 'munsi_theme_pref';

export const secureStorage = {
  async getAccessToken() {
    return SecureStore.getItemAsync(ACCESS_KEY);
  },
  async getRefreshToken() {
    return SecureStore.getItemAsync(REFRESH_KEY);
  },
  async saveTokens(accessToken, refreshToken) {
    if (accessToken) await SecureStore.setItemAsync(ACCESS_KEY, accessToken);
    if (refreshToken) await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
  },
  async clearTokens() {
    await SecureStore.deleteItemAsync(ACCESS_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  },
  async getTheme() {
    return (await SecureStore.getItemAsync(THEME_KEY)) || 'system';
  },
  async saveTheme(theme) {
    await SecureStore.setItemAsync(THEME_KEY, theme);
  },
};
