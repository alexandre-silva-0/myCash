import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Divider, FAB, Text, TouchableRipple } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/category-icon';
import { EmptyState } from '@/components/empty-state';
import { listCategories } from '@/domain/categories';
import { ruleAppliesTo } from '@/domain/recurring';
import type { Category, RecurringRule } from '@/domain/types';
import { listRecords } from '@/db/repository';
import { useLiveQuery } from '@/db/use-live-query';
import { useAppTheme } from '@/theme/use-app-theme';
import { useI18n, usePreferences } from '@/i18n';
import { currentMonth } from '@/utils/dates';

export default function RecurringScreen() {
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const { prefs } = usePreferences();
  const insets = useSafeAreaInsets();
  const { data: rules = [] } = useLiveQuery(
    () => listRecords<RecurringRule>('recurringRules', '1 = 1', [], 'type DESC, dayOfMonth, description COLLATE NOCASE'),
    [],
    ['recurringRules'],
  );
  const { data: categories = [] } = useLiveQuery(() => listCategories(true), [], ['categories']);
  const byId = useMemo(() => new Map<string, Category>(categories.map((c) => [c.id, c])), [categories]);

  const month = currentMonth();
  const current = rules.filter((r) => ruleAppliesTo(r, month) || r.startMonth > month);
  const ended = rules.filter((r) => !current.includes(r));
  const totalIncome = current.filter((r) => r.type === 'income' && ruleAppliesTo(r, month)).reduce((s, r) => s + r.amountCents, 0);
  const totalExpense = current.filter((r) => r.type === 'expense' && ruleAppliesTo(r, month)).reduce((s, r) => s + r.amountCents, 0);

  const renderGroup = (title: string, list: RecurringRule[]) =>
    list.length > 0 && (
      <View style={styles.gap}>
        <Text variant="labelLarge" style={[styles.subheader, { color: theme.colors.onSurfaceVariant }]}>
          {title}
        </Text>
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          {list.map((r, i) => {
            const cat = r.categoryId ? byId.get(r.categoryId) : undefined;
            const status = !r.active
              ? s.recurring.paused
              : r.startMonth > month
                ? s.recurring.startsIn(f.month(r.startMonth))
                : r.endMonth && r.endMonth < month
                  ? s.recurring.endedIn(f.month(r.endMonth))
                  : r.endMonth
                    ? s.recurring.until(f.month(r.endMonth))
                    : null;
            const salary = prefs?.salaryRuleId === r.id;
            return (
              <View key={r.id}>
                {i > 0 && <Divider style={styles.divider} />}
                <TouchableRipple onPress={() => router.push({ pathname: '/recurring-form', params: { id: r.id } })}>
                  <View style={styles.row}>
                    <CategoryIcon icon={cat?.icon} color={cat?.color} />
                    <View style={styles.flex}>
                      <Text variant="bodyLarge" numberOfLines={1} style={styles.title}>
                        {r.description}
                      </Text>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {s.recurring.everyDay(r.dayOfMonth)}
                        {cat ? ` · ${cat.name}` : ''}
                        {status ? ` · ${status}` : ''}
                        {salary ? ` · ${s.recurring.salaryTag}` : ''}
                      </Text>
                    </View>
                    <Text
                      variant="titleSmall"
                      style={[styles.amount, { color: r.type === 'income' ? theme.finance.income : theme.colors.onSurface }]}>
                      {f.money(r.amountCents)}
                    </Text>
                  </View>
                </TouchableRipple>
              </View>
            );
          })}
        </View>
      </View>
    );

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 96 + insets.bottom }]}>
        {rules.length === 0 ? (
          <EmptyState
            icon="repeat"
            title={s.recurring.emptyTitle}
            description={s.recurring.emptyText}
          />
        ) : (
          <>
            <View style={styles.totals}>
              <View style={[styles.total, { backgroundColor: theme.finance.incomeContainer }]}>
                <Text variant="labelMedium" style={{ color: theme.finance.income }}>
                  {s.recurring.fixedIncomePerMonth}
                </Text>
                <Text variant="titleMedium" style={[styles.amount, { color: theme.finance.income }]}>
                  {f.money(totalIncome)}
                </Text>
              </View>
              <View style={[styles.total, { backgroundColor: theme.finance.expenseContainer }]}>
                <Text variant="labelMedium" style={{ color: theme.finance.expense }}>
                  {s.recurring.fixedExpensePerMonth}
                </Text>
                <Text variant="titleMedium" style={[styles.amount, { color: theme.finance.expense }]}>
                  {f.money(totalExpense)}
                </Text>
              </View>
            </View>
            {renderGroup(s.recurring.monthlyIncomes, current.filter((r) => r.type === 'income'))}
            {renderGroup(s.recurring.fixedExpenses, current.filter((r) => r.type === 'expense'))}
            {renderGroup(s.recurring.endedPaused, ended)}
          </>
        )}
      </ScrollView>
      <FAB
        icon="plus"
        label={s.recurring.newFixed}
        style={[styles.fab, { bottom: 16 + insets.bottom }]}
        onPress={() => router.push('/recurring-form')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 6 },
  container: { padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' },
  totals: { flexDirection: 'row', gap: 8 },
  total: { flex: 1, borderRadius: 16, padding: 12, gap: 2 },
  subheader: { marginTop: 8, marginLeft: 4 },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 16 },
  title: { fontWeight: '500' },
  amount: { fontWeight: '700' },
  divider: { marginLeft: 68 },
  fab: { position: 'absolute', right: 16 },
});
