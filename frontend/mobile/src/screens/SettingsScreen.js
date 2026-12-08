import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Card, List, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { mobileApi } from '../services/financeApi';
import { getErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { ScreenState } from '../components/ScreenState';

export function SettingsScreen() {
  const { user, logout, refreshUser } = useAuth();
  const { themePref, setTheme } = useAppTheme();

  const [currency, setCurrency] = useState(user?.currency || 'USD');
  const [openingBalance, setOpeningBalance] = useState('0.00');
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [s, n] = await Promise.all([mobileApi.getSettings(), mobileApi.listNotifications()]);
      setCurrency(s.currency || 'USD');
      setOpeningBalance(String(s.opening_balance ?? '0.00'));
      setNotifications(n.items || []);
    } catch (err) {
      setMessage(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async () => {
    try {
      await mobileApi.updateSettings({
        theme: themePref,
        currency: currency.trim().toUpperCase() || 'USD',
        openingBalance,
      });
      await refreshUser();
      setMessage('Settings saved');
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  };

  if (loading) return <ScreenState type="loading" title="Loading settings..." />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <Card.Title title={user?.full_name || 'Account'} subtitle={user?.email} />
        <Card.Content style={styles.cardBody}>
          <Text variant="labelMedium">Theme</Text>
          <SegmentedButtons
            value={themePref}
            onValueChange={setTheme}
            buttons={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />

          <TextInput
            label="Currency"
            mode="outlined"
            maxLength={3}
            autoCapitalize="characters"
            value={currency}
            onChangeText={setCurrency}
          />
          <TextInput
            label="Opening Balance"
            mode="outlined"
            keyboardType="decimal-pad"
            value={openingBalance}
            onChangeText={setOpeningBalance}
          />

          {Boolean(message) && <Text>{message}</Text>}

          <Button mode="contained" onPress={handleSave}>
            Save Settings
          </Button>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Title title="Notifications" />
        <Card.Content>
          {notifications.length === 0 ? (
            <Text>No notifications.</Text>
          ) : (
            notifications.slice(0, 5).map((n) => (
              <List.Item
                key={n.id}
                title={n.title}
                description={n.message}
                right={() =>
                  !n.is_read ? (
                    <Button
                      compact
                      onPress={async () => {
                        await mobileApi.markNotificationRead(n.id);
                        loadSettings();
                      }}
                    >
                      Mark Read
                    </Button>
                  ) : null
                }
              />
            ))
          )}
        </Card.Content>
      </Card>

      <Button mode="outlined" textColor="#dc2626" onPress={logout}>
        Sign Out
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 96 },
  card: { marginBottom: 14 },
  cardBody: { gap: 12 },
});
