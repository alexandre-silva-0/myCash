import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';


import { useAuth } from '@/auth/auth-context';
import { AndroidAppDialog } from '@/components/android-app';
import { AuthFormLayout } from '@/components/auth-form-layout';
import { PasswordInput } from '@/components/password-input';
import { errorText, useI18n } from '@/i18n';
import { useAndroidApk } from '@/utils/android-app';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { s } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const apk = useAndroidApk();
  const [showApk, setShowApk] = useState(false);

  const canSubmit = email.trim().length > 0 && password.length > 0 && !loading;

  async function submit() {
    if (!canSubmit) return;
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(errorText(err, s, s.auth.signInFailed));
      setLoading(false);
    }
  }

  return (
    <AuthFormLayout subtitle={s.auth.loginSubtitle}>
      <TextInput
        mode="outlined"
        label={s.auth.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <PasswordInput
        label={s.auth.password}
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <HelperText type="error" visible={!!error}>
        {error}
      </HelperText>
      <Button mode="contained" onPress={submit} loading={loading} disabled={!canSubmit} contentStyle={styles.button}>
        {s.auth.signIn}
      </Button>
      <View style={styles.footer}>
        <Text variant="bodyMedium">{s.auth.noAccount}</Text>
        <Link href="/register" asChild>
          <Button mode="text" compact>
            {s.auth.createAccount}
          </Button>
        </Link>
      </View>
      {apk && (
        <>
          <Button mode="text" icon="android" onPress={() => setShowApk(true)} style={styles.apk}>
            {s.auth.downloadAndroid}
          </Button>
          <AndroidAppDialog info={apk} visible={showApk} onDismiss={() => setShowApk(false)} />
        </>
      )}
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 6 },
  apk: { alignSelf: 'center', marginTop: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 8 },
});
