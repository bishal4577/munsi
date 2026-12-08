import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';

export function ScreenState({ type = 'loading', title, message, onRetry }) {
  return (
    <View style={styles.container}>
      {type === 'loading' && <ActivityIndicator size="large" />}
      {title && (
        <Text variant="titleMedium" style={styles.title}>
          {title}
        </Text>
      )}
      {message && (
        <Text variant="bodyMedium" style={styles.message}>
          {message}
        </Text>
      )}
      {type === 'error' && onRetry && (
        <Button mode="contained-tonal" onPress={onRetry} style={styles.button}>
          Try Again
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  title: {
    marginTop: 8,
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    opacity: 0.75,
  },
  button: {
    marginTop: 12,
  },
});
