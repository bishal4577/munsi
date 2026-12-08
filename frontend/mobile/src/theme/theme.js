import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';

export const lightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#4338ca',
    secondary: '#7c3aed',
    background: '#f8fafc',
    surface: '#ffffff',
    surfaceVariant: '#f1f5f9',
    onBackground: '#0f172a',
    onSurface: '#0f172a',
    outline: '#cbd5e1',
    outlineVariant: '#e2e8f0',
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
    surfaceVariant: '#1e293b',
    onBackground: '#f8fafc',
    onSurface: '#f8fafc',
    outline: '#334155',
    outlineVariant: '#1e293b',
    error: '#ef4444',
  },
};
