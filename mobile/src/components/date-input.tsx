import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, TextInput } from 'react-native-paper';

import { useI18n } from '@/i18n';
import { maskDate, parseDate, toDateText } from '@/i18n/format';
import { todayIso, yesterdayIso } from '@/utils/dates';

/**
 * Data digitada no formato do idioma (dd/mm/aaaa ou mm/dd/yyyy), com atalhos
 * "Hoje" e "Ontem". `value`/`onChange` em AAAA-MM-DD.
 */
export function DateInput({
  label,
  value,
  onChange,
  shortcuts = true,
}: {
  label?: string;
  value: string | null;
  onChange: (isoDate: string | null) => void;
  shortcuts?: boolean;
}) {
  const { s, f } = useI18n();
  const order = f.dateOrder;
  const [text, setText] = useState(value ? toDateText(value, order) : '');
  const [lastValue, setLastValue] = useState(value);
  const [lastOrder, setLastOrder] = useState(order);

  // Valor mudou por fora (atalho "Hoje", carregamento do registro) ou o idioma mudou: atualiza o texto.
  if (value !== lastValue || order !== lastOrder) {
    setLastValue(value);
    setLastOrder(order);
    if (value && (order !== lastOrder || parseDate(text, order) !== value)) setText(toDateText(value, order));
  }

  const yesterday = yesterdayIso();
  const invalid = text.length === 10 && parseDate(text, order) === null;

  return (
    <View style={styles.gap}>
      <TextInput
        mode="outlined"
        label={label ?? s.common.date}
        value={text}
        placeholder={s.datePlaceholder}
        keyboardType="number-pad"
        left={<TextInput.Icon icon="calendar-month-outline" />}
        error={invalid}
        onChangeText={(t) => {
          const masked = maskDate(t);
          setText(masked);
          onChange(parseDate(masked, order));
        }}
      />
      {invalid && <HelperText type="error">{s.common.invalidDate}</HelperText>}
      {shortcuts && (
        <View style={styles.row}>
          <Chip compact selected={value === todayIso()} onPress={() => onChange(todayIso())}>
            {s.common.today}
          </Chip>
          <Chip compact selected={value === yesterday} onPress={() => onChange(yesterday)}>
            {s.common.yesterday}
          </Chip>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 6 },
  row: { flexDirection: 'row', gap: 8 },
});
