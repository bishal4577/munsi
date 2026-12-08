import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';

export const lightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#4338ca',
    secondary: '#7c3aed',
    background: '#f8fafc',
    surface: '#ffffff',
    error: '#dc2626',
  },
};

export const darkTheme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#6366f1',
    secondary: '#8b5cf6',
    background: '#0b1120',
    surface: '#111827',
    error: '#ef4444',
  },
};
