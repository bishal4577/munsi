import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { mobileApi } from '../services/financeApi';
import { secureStorage } from '../services/secureStorage';
import { useAppTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useAppTheme();

  const loadUser = useCallback(async () => {
    try {
      const token = await secureStorage.getAccessToken();
      if (!token) {
        setUser(null);
        return;
      }
      const currentUser = await mobileApi.me();
      setUser(currentUser);
      if (currentUser?.theme) {
        setTheme(currentUser.theme);
      }
    } catch {
      await secureStorage.clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    const data = await mobileApi.login(credentials);
    await secureStorage.saveTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    if (data.user?.theme) setTheme(data.user.theme);
    return data.user;
  };

  const register = async (payload) => {
    const data = await mobileApi.register(payload);
    await secureStorage.saveTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    if (data.user?.theme) setTheme(data.user.theme);
    return data.user;
  };

  const logout = async () => {
    try {
      const refreshToken = await secureStorage.getRefreshToken();
      if (refreshToken) {
        await mobileApi.logout(refreshToken);
      }
    } finally {
      await secureStorage.clearTokens();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
