import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Surface, Text, TextInput, useTheme } from 'react-native-paper';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/apiClient';

export function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const theme = useTheme();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    setError('');
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      setError('Enter your name, valid email, and a password of at least 8 characters');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        currency: currency.trim().toUpperCase() || 'USD',
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <View style={[styles.logoBadge, { backgroundColor: theme.colors.primary }]}>
            <Text style={styles.logoText}>M</Text>
          </View>
          <Text variant="headlineSmall" style={styles.brandName}>
            Munsi
          </Text>
        </View>

        <Surface style={styles.card} elevation={2}>
          <Text variant="headlineSmall" style={styles.title}>
            Create Account
          </Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            Track income, expenses, lending &amp; borrowing.
          </Text>

          <View style={styles.form}>
            <TextInput
              label="Full Name"
              mode="outlined"
              value={fullName}
              onChangeText={setFullName}
            />
            <TextInput
              label="Email"
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              label="Password"
              mode="outlined"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            <TextInput
              label="Currency (e.g., USD, INR)"
              mode="outlined"
              autoCapitalize="characters"
              maxLength={3}
              value={currency}
              onChangeText={setCurrency}
            />

            {Boolean(error) && <HelperText type="error">{error}</HelperText>}

            <Button
              mode="contained"
              onPress={handleRegister}
              loading={submitting}
              disabled={submitting}
              style={styles.primaryBtn}
            >
              Register
            </Button>
            <Button mode="text" onPress={() => navigation.goBack()}>
              Already have an account? Sign In
            </Button>
          </View>
        </Surface>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 20,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 18,
  },
  brandName: {
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    padding: 20,
  },
  title: { fontWeight: '700', marginBottom: 4 },
  subtitle: { opacity: 0.72, marginBottom: 18 },
  form: { gap: 12 },
  primaryBtn: {
    marginTop: 4,
    paddingVertical: 4,
    borderRadius: 10,
  },
});
