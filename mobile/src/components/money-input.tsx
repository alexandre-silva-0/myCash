import { TextInput } from 'react-native-paper';

import { formatMoney } from '@/utils/format';

/**
 * Campo de valor em reais. Guarda centavos: digitar "1234" mostra "R$ 12,34".
 */
export function MoneyInput({
  label = 'Valor',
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
  return (
    <TextInput
      mode="outlined"
      label={label}
      value={formatMoney(cents)}
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, '').slice(0, 11);
        onChange(digits ? Number(digits) : 0);
      }}
      keyboardType="number-pad"
      error={error}
      autoFocus={autoFocus}
      left={<TextInput.Icon icon="cash" />}
      selection={{ start: formatMoney(cents).length, end: formatMoney(cents).length }}
    />
  );
}
