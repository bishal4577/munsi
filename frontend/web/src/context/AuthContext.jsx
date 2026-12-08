import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api/authApi';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  const syncUserTheme = useCallback(
    (u) => {
      if (u?.theme) {
        setTheme(u.theme);
      }
    },
    [setTheme]
  );

  const loadUser = useCallback(async () => {
    try {
      const currentUser = await authApi.me();
      setUser(currentUser);
      syncUserTheme(currentUser);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [syncUserTheme]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    setUser(data.user);
    syncUserTheme(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    setUser(data.user);
    syncUserTheme(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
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
