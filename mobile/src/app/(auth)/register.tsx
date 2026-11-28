import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';


import { useAuth } from '@/auth/auth-context';
import { AuthFormLayout } from '@/components/auth-form-layout';
import { PasswordInput } from '@/components/password-input';
import { errorText, useI18n } from '@/i18n';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const { s } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const emailInvalid = email.length > 0 && !EMAIL_RE.test(email.trim());
  const passwordShort = password.length > 0 && password.length < 8;
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit =
    name.trim().length > 0 && EMAIL_RE.test(email.trim()) && password.length >= 8 && confirm === password && !loading;

  async function submit() {
    if (!canSubmit) return;
    setError(null);
    setLoading(true);
    try {
      await signUp(name.trim(), email.trim(), password);
    } catch (err) {
      setError(errorText(err, s, s.auth.createFailed));
      setLoading(false);
    }
  }

  return (
    <AuthFormLayout subtitle={s.auth.registerSubtitle}>
      <TextInput
        mode="outlined"
        label={s.common.name}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
      />
      <View>
        <TextInput
          mode="outlined"
          label={s.auth.email}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          error={emailInvalid}
        />
        {emailInvalid && <HelperText type="error">{s.auth.invalidEmail}</HelperText>}
      </View>
      <View>
        <PasswordInput
          label={s.auth.password}
          value={password}
          onChangeText={setPassword}
          autoComplete="new-password"
          textContentType="newPassword"
          error={passwordShort}
        />
        <HelperText type={passwordShort ? 'error' : 'info'}>{s.auth.passwordMin}</HelperText>
      </View>
      <View>
        <PasswordInput
          label={s.auth.confirmPassword}
          value={confirm}
          onChangeText={setConfirm}
          autoComplete="new-password"
          textContentType="newPassword"
          error={mismatch}
          onSubmitEditing={submit}
        />
        {mismatch && <HelperText type="error">{s.auth.passwordMismatch}</HelperText>}
      </View>
      <HelperText type="error" visible={!!error}>
        {error}
      </HelperText>
      <Button mode="contained" onPress={submit} loading={loading} disabled={!canSubmit} contentStyle={styles.button}>
        {s.auth.createAccount}
      </Button>
      <View style={styles.footer}>
        <Text variant="bodyMedium">{s.auth.haveAccount}</Text>
        <Link href="/login" asChild>
          <Button mode="text" compact>
            {s.auth.signIn}
          </Button>
        </Link>
      </View>
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 8 },
});
