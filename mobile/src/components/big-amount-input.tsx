import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { HelperText, Text } from 'react-native-paper';

import { useI18n } from '@/i18n';
import { moneyText } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

import { digitsToCents } from './money-input';

/**
 * Valor em destaque no topo do formulário. Digitar "1234" mostra "R$ 12,34"
 * (centavos sem precisar de vírgula; em moedas sem centavos, "1234" = 1.234).
 */
export function BigAmountInput({
  label,
  cents,
  onChange,
  color,
  error,
  autoFocus,
  editable = true,
}: {
  label: string;
  cents: number;
  onChange: (cents: number) => void;
  color: string;
  error?: string | null;
  autoFocus?: boolean;
  /** false = só mostra o valor (ex.: calculado pelas horas). */
  editable?: boolean;
}) {
  const theme = useAppTheme();
  const { f } = useI18n();
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const text = f.money(cents);

  return (
    <Pressable onPress={() => ref.current?.focus()} style={styles.container} accessibilityLabel={label}>
      <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      <View style={[styles.underline, { borderColor: error ? theme.colors.error : color + '55' }]}>
        <TextInput
          ref={ref}
          value={text}
          editable={editable}
          onChangeText={(t) => onChange(digitsToCents(t, f.digits))}
          keyboardType="number-pad"
          autoFocus={autoFocus}
          selection={{ start: text.length, end: text.length }}
          style={[styles.input, moneyText, { color: cents > 0 ? color : theme.colors.onSurfaceVariant }]}
          accessibilityLabel={label}
          selectTextOnFocus={false}
        />
      </View>
      {error ? <HelperText type="error">{error}</HelperText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 8, gap: 2 },
  underline: { borderBottomWidth: 2, paddingHorizontal: 8, minWidth: 220 },
  input: {
    fontSize: 40,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 4,
    outlineStyle: 'none',
  } as object,
});
