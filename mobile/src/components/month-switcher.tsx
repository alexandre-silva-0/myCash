import { StyleSheet, View } from 'react-native';
import { IconButton, Text, TouchableRipple } from 'react-native-paper';

import { useI18n } from '@/i18n';
import { useAppTheme } from '@/theme/use-app-theme';
import { addMonths, currentMonth } from '@/utils/dates';

/** "‹ Novembro de 2026 ›". Tocar no nome volta para o mês atual. */
export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const isCurrent = month === currentMonth();
  return (
    <View style={[styles.row, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <IconButton icon="chevron-left" onPress={() => onChange(addMonths(month, -1))} accessibilityLabel={s.common.previousMonth} />
      <TouchableRipple
        onPress={() => onChange(currentMonth())}
        disabled={isCurrent}
        style={styles.center}
        borderless
        accessibilityLabel={isCurrent ? f.month(month) : s.common.backToCurrentMonthA11y(f.month(month))}>
        <View style={styles.centerInner}>
          <Text variant="titleMedium" style={styles.title}>
            {f.month(month)}
          </Text>
          {!isCurrent && (
            <Text variant="labelSmall" style={{ color: theme.colors.primary }}>
              {s.common.backToCurrentMonth}
            </Text>
          )}
        </View>
      </TouchableRipple>
      <IconButton icon="chevron-right" onPress={() => onChange(addMonths(month, 1))} accessibilityLabel={s.common.nextMonth} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 1 },
  center: { flex: 1, borderRadius: 12 },
  centerInner: { alignItems: 'center', paddingVertical: 6 },
  title: { fontWeight: '600' },
});
