import { TextInput } from 'react-native-paper';

import { useI18n } from '@/i18n';

/** Digitado -> centavos, respeitando as casas decimais da moeda (iene: "1234" = ¥1.234). */
export function digitsToCents(text: string, digits: number): number {
  const factor = 10 ** (2 - digits);
  const raw = text.replace(/\D/g, '').slice(0, 11 - (2 - digits));
  return raw ? Number(raw) * factor : 0;
}

/**
 * Campo de valor na moeda da conta. Guarda centavos: digitar "1234" mostra "R$ 12,34".
 */
export function MoneyInput({
  label,
  cents,
  onChange,
  error,
  autoFocus,
}: {
  label?: string;
  cents: number;
  onChange: (cents: number) => void;
  error?: boolean;
  autoFocus?: boolean;
}) {
  const { s, f } = useI18n();
  const text = f.money(cents);
  return (
    <TextInput
      mode="outlined"
      label={label ?? s.common.amount}
      value={text}
      onChangeText={(t) => onChange(digitsToCents(t, f.digits))}
      keyboardType="number-pad"
      error={error}
      autoFocus={autoFocus}
      left={<TextInput.Icon icon="cash" />}
      selection={{ start: text.length, end: text.length }}
    />
  );
}
