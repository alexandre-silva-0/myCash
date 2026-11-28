import { StyleSheet, View } from 'react-native';
import { IconButton, Text, TouchableRipple } from 'react-native-paper';

import { useAppTheme } from '@/theme/use-app-theme';
import { addMonths, currentMonth } from '@/utils/dates';
import { formatMonth } from '@/utils/format';

/** "‹ Novembro de 2026 ›". Tocar no nome volta para o mês atual. */
export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const theme = useAppTheme();
  const isCurrent = month === currentMonth();
  return (
    <View style={[styles.row, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <IconButton icon="chevron-left" onPress={() => onChange(addMonths(month, -1))} accessibilityLabel="Mês anterior" />
      <TouchableRipple
        onPress={() => onChange(currentMonth())}
        disabled={isCurrent}
        style={styles.center}
        borderless
        accessibilityLabel={isCurrent ? formatMonth(month) : `${formatMonth(month)}. Toque para voltar ao mês atual`}>
        <View style={styles.centerInner}>
          <Text variant="titleMedium" style={styles.title}>
            {formatMonth(month)}
          </Text>
          {!isCurrent && (
            <Text variant="labelSmall" style={{ color: theme.colors.primary }}>
              voltar para o mês atual
            </Text>
          )}
        </View>
      </TouchableRipple>
      <IconButton icon="chevron-right" onPress={() => onChange(addMonths(month, 1))} accessibilityLabel="Próximo mês" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 1 },
  center: { flex: 1, borderRadius: 12 },
  centerInner: { alignItems: 'center', paddingVertical: 6 },
  title: { fontWeight: '600' },
});
