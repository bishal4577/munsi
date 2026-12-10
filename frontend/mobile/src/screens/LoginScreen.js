import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Surface, Text, TextInput, useTheme } from 'react-native-paper';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/apiClient';

export function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required');
      return;
    }
    setSubmitting(true);
    try {
      await login({
        email: email.trim(),
        password,
        ...(mfaRequired && mfaCode.trim() ? { mfaCode: mfaCode.trim() } : {}),
      });
    } catch (err) {
      if (err?.response?.data?.code === 'MFA_REQUIRED') {
        setMfaRequired(true);
        setError('Enter your 6-digit authenticator code or recovery code');
      } else {
        setError(getErrorMessage(err, 'Unable to sign in'));
      }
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
            Sign In
          </Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            Manage your personal finances with clarity.
          </Text>

          <View style={styles.form}>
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

            {mfaRequired && (
              <TextInput
                label="Authenticator or Recovery Code"
                mode="outlined"
                autoCapitalize="characters"
                value={mfaCode}
                onChangeText={setMfaCode}
              />
            )}

            {Boolean(error) && <HelperText type="error">{error}</HelperText>}

            <Button
              mode="contained"
              onPress={handleLogin}
              loading={submitting}
              disabled={submitting}
              style={styles.primaryBtn}
            >
              Sign In
            </Button>
            <Button mode="text" onPress={() => navigation.navigate('Register')}>
              New to Munsi? Create an Account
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
  title: {
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    opacity: 0.72,
    marginBottom: 18,
  },
  form: {
    gap: 12,
  },
  primaryBtn: {
    marginTop: 4,
    paddingVertical: 4,
    borderRadius: 10,
  },
});
