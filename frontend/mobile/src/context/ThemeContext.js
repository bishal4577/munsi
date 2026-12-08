import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { darkTheme, lightTheme } from '../theme/theme';
import { secureStorage } from '../services/secureStorage';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [themePref, setThemePref] = useState('system');

  useEffect(() => {
    secureStorage.getTheme().then(setThemePref);
  }, []);

  const setTheme = useCallback(async (next) => {
    setThemePref(next);
    await secureStorage.saveTheme(next);
  }, []);

  const isDark = themePref === 'dark' || (themePref === 'system' && systemScheme === 'dark');
  const paperTheme = isDark ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider value={{ themePref, setTheme, isDark, paperTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used inside ThemeProvider');
  return ctx;
}
