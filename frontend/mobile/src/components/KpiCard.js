import { StyleSheet } from 'react-native';
import { Card, Text } from 'react-native-paper';

export function KpiCard({ label, value, color }) {
  return (
    <Card style={styles.card} mode="elevated">
      <Card.Content>
        <Text variant="labelSmall" style={styles.label}>
          {label}
        </Text>
        <Text variant="titleMedium" style={[styles.value, color ? { color } : null]}>
          {value}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '46%',
    marginBottom: 10,
  },
  label: {
    opacity: 0.7,
    textTransform: 'uppercase',
  },
  value: {
    marginTop: 4,
    fontWeight: '700',
  },
});
