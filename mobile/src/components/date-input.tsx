import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, IconButton, Portal, Text } from 'react-native-paper';

import { useI18n } from '@/i18n';
import { useAppTheme } from '@/theme/use-app-theme';
import { addMonths, daysInMonth, monthOf, todayIso, yesterdayIso } from '@/utils/dates';

/**
 * Campo de data: toque abre um calendário (sem teclado). Atalhos "Hoje" e "Ontem".
 * `value`/`onChange` em AAAA-MM-DD.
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
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const [open, setOpen] = useState(false);
  const yesterday = yesterdayIso();

  return (
    <View style={styles.gap}>
      {/* Campo no visual dos outros (contorno), mas é um botão: abre o calendário, sem teclado. */}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? s.common.date}: ${value ? f.fullDate(value) : s.common.pickDate}`}
        style={({ pressed }) => [
          styles.field,
          { borderColor: theme.colors.outline, backgroundColor: pressed ? theme.colors.surfaceVariant : theme.colors.background },
        ]}>
        <MaterialCommunityIcons name="calendar-month-outline" size={24} color={theme.colors.onSurfaceVariant} />
        <View style={styles.flex}>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {label ?? s.common.date}
          </Text>
          <Text variant="bodyLarge" numberOfLines={1} style={{ color: value ? theme.colors.onSurface : theme.colors.onSurfaceVariant }}>
            {value ? f.fullDate(value) : s.common.pickDate}
          </Text>
        </View>
        <MaterialCommunityIcons name="menu-down" size={24} color={theme.colors.onSurfaceVariant} />
      </Pressable>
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
      <CalendarDialog
        visible={open}
        value={value}
        onDismiss={() => setOpen(false)}
        onPick={(d) => {
          setOpen(false);
          onChange(d);
        }}
      />
    </View>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Calendário de um mês em diálogo: setas trocam o mês, toque no dia escolhe. */
function CalendarDialog({
  visible,
  value,
  onDismiss,
  onPick,
}: {
  visible: boolean;
  value: string | null;
  onDismiss: () => void;
  onPick: (isoDate: string) => void;
}) {
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const today = todayIso();
  const [month, setMonth] = useState(monthOf(value ?? today));
  const [wasVisible, setWasVisible] = useState(false);

  // Ao abrir: mostra o mês da data escolhida.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setMonth(monthOf(value ?? today));
  }

  // Dia da semana do dia 1 (0 = domingo), deslocado pelo início da semana do idioma.
  const [y, m] = month.split('-').map(Number);
  const firstWeekday = new Date(y!, m! - 1, 1).getDay();
  const offset = (firstWeekday - f.weekStart + 7) % 7;
  const total = daysInMonth(month);
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <View style={styles.header}>
          <IconButton icon="chevron-left" onPress={() => setMonth(addMonths(month, -1))} accessibilityLabel={s.common.previousMonth} />
          <Text variant="titleMedium" style={styles.monthTitle}>
            {f.month(month)}
          </Text>
          <IconButton icon="chevron-right" onPress={() => setMonth(addMonths(month, 1))} accessibilityLabel={s.common.nextMonth} />
        </View>
        <View style={styles.grid}>
          <View style={styles.week}>
            {f.weekdayInitials().map((w, i) => (
              <Text key={i} variant="labelSmall" style={[styles.cell, styles.weekday, { color: theme.colors.onSurfaceVariant }]}>
                {w}
              </Text>
            ))}
          </View>
          {weeks.map((week, wi) => (
            <View key={wi} style={styles.week}>
              {week.map((d, di) => {
                if (d === null) return <View key={di} style={styles.cell} />;
                const iso = `${month}-${pad(d)}`;
                const selected = iso === value;
                const isToday = iso === today;
                return (
                  <Pressable
                    key={di}
                    onPress={() => onPick(iso)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={f.fullDate(iso)}
                    style={styles.cell}>
                    {({ hovered }: { hovered?: boolean }) => (
                      <View
                        style={[
                          styles.day,
                          selected && { backgroundColor: theme.colors.primary },
                          !selected && isToday && { borderWidth: 1.5, borderColor: theme.colors.primary },
                          !selected && hovered && { backgroundColor: theme.colors.surfaceVariant },
                        ]}>
                        <Text
                          variant="bodyMedium"
                          style={[
                            { color: selected ? theme.colors.onPrimary : isToday ? theme.colors.primary : theme.colors.onSurface },
                            (selected || isToday) && styles.bold,
                          ]}>
                          {d}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <Dialog.Actions>
          <Button onPress={() => onPick(today)}>{s.common.today}</Button>
          <Button onPress={onDismiss}>{s.common.cancel}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 6 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 56,
  },
  dialog: { maxWidth: 380, width: '92%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 4 },
  monthTitle: { flex: 1, textAlign: 'center', fontWeight: '700' },
  grid: { paddingHorizontal: 16, gap: 2 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 42 },
  weekday: { textAlignVertical: 'center', textAlign: 'center', lineHeight: 42 },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  bold: { fontWeight: '700' },
});
