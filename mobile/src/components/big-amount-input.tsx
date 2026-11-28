import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { HelperText, Text } from 'react-native-paper';

import { useAppTheme } from '@/theme/use-app-theme';
import { formatMoney } from '@/utils/format';

/**
 * Valor em destaque no topo do formulário. Digitar "1234" mostra "R$ 12,34"
 * (sempre centavos, sem precisar de vírgula). Teclado numérico.
 */
export function BigAmountInput({
  label,
  cents,
  onChange,
  color,
  error,
  autoFocus,
}: {
  label: string;
  cents: number;
  onChange: (cents: number) => void;
  color: string;
  error?: string | null;
  autoFocus?: boolean;
}) {
  const theme = useAppTheme();
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const text = formatMoney(cents);

  return (
    <Pressable onPress={() => ref.current?.focus()} style={styles.container} accessibilityLabel={label}>
      <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      <View style={[styles.underline, { borderColor: error ? theme.colors.error : color + '55' }]}>
        <TextInput
          ref={ref}
          value={text}
          onChangeText={(t) => {
            const digits = t.replace(/\D/g, '').slice(0, 11);
            onChange(digits ? Number(digits) : 0);
          }}
          keyboardType="number-pad"
          autoFocus={autoFocus}
          selection={{ start: text.length, end: text.length }}
          style={[styles.input, { color: cents > 0 ? color : theme.colors.onSurfaceVariant }]}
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
