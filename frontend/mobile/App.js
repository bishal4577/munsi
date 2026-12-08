import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { PaperProvider, Text } from 'react-native-paper';
import { lightTheme } from './src/theme/theme';

export default function App() {
  return (
    <PaperProvider theme={lightTheme}>
      <View style={styles.container}>
        <Text variant="headlineMedium" style={styles.title}>
          Munsi
        </Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Personal Finance Management — Mobile Foundation
        </Text>
        <StatusBar style="auto" />
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: lightTheme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontWeight: '700',
    color: lightTheme.colors.primary,
    marginBottom: 8,
  },
  subtitle: {
    color: '#475569',
    textAlign: 'center',
  },
});
