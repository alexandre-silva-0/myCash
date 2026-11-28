import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, TextInput } from 'react-native-paper';

import { maskBrDate, parseBrDate, toBrDate, toIsoDate, todayIso } from '@/utils/dates';

/** Data no formato dd/mm/aaaa, com atalhos "Hoje" e "Ontem". `value`/`onChange` em AAAA-MM-DD. */
export function DateInput({
  label = 'Data',
  value,
  onChange,
  shortcuts = true,
}: {
  label?: string;
  value: string | null;
  onChange: (isoDate: string | null) => void;
  shortcuts?: boolean;
}) {
  const [text, setText] = useState(value ? toBrDate(value) : '');
  const [lastValue, setLastValue] = useState(value);

  // Valor mudou por fora (atalho "Hoje", carregamento do registro): atualiza o texto.
  if (value !== lastValue) {
    setLastValue(value);
    if (value && parseBrDate(text) !== value) setText(toBrDate(value));
  }

  const yesterday = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toIsoDate(d);
  })();
  const invalid = text.length === 10 && parseBrDate(text) === null;

  return (
    <View style={styles.gap}>
      <TextInput
        mode="outlined"
        label={label}
        value={text}
        placeholder="dd/mm/aaaa"
        keyboardType="number-pad"
        left={<TextInput.Icon icon="calendar-month-outline" />}
        error={invalid}
        onChangeText={(t) => {
          const masked = maskBrDate(t);
          setText(masked);
          onChange(parseBrDate(masked));
        }}
      />
      {invalid && <HelperText type="error">Data inválida</HelperText>}
      {shortcuts && (
        <View style={styles.row}>
          <Chip compact selected={value === todayIso()} onPress={() => onChange(todayIso())}>
            Hoje
          </Chip>
          <Chip compact selected={value === yesterday} onPress={() => onChange(yesterday)}>
            Ontem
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
