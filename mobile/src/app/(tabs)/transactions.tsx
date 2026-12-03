import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, SectionList, StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Button, Divider, FAB, SegmentedButtons, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { MonthSwitcher } from '@/components/month-switcher';
import { TransactionItem } from '@/components/transaction-item';
import { listCategories } from '@/domain/categories';
import { ensureRecurringForMonth } from '@/domain/recurring';
import { monthTransactions, setPaid, summarize } from '@/domain/transactions';
import type { Category, Transaction } from '@/domain/types';
import { useLiveQuery } from '@/db/use-live-query';
import { useSyncState } from '@/sync/sync-manager';
import { moneyText } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { TourTarget } from '@/tour/tour';
import { useI18n } from '@/i18n';
import { currentMonth, todayIso, yesterdayIso } from '@/utils/dates';
import { useLayout } from '@/utils/layout';
import { useMonthSwipe } from '@/utils/month-swipe';

type Filter = 'all' | 'income' | 'expense' | 'pending';

export default function TransactionsScreen() {
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(currentMonth());
  const [filter, setFilter] = useState<Filter>('all');
  const { wide } = useLayout();
  const sync = useSyncState();
  // Arrastar para os lados (inclusive em cima da lista) troca o mês.
  const swipe = useMonthSwipe(setMonth);

  // Gera os fixos do mês aberto (e de novo quando a sincronização traz regras novas).
  useEffect(() => {
    void ensureRecurringForMonth(month);
  }, [month, sync.lastSyncedAt]);

  const { data: list = [] } = useLiveQuery(() => monthTransactions(month), [month], ['transactions']);
  const { data: categories = [] } = useLiveQuery(() => listCategories(true), [], ['categories']);
  const byId = useMemo(() => new Map<string, Category>(categories.map((c) => [c.id, c])), [categories]);
  const summary = summarize(list);

  const sections = useMemo(() => {
    const filtered = list.filter((t) =>
      filter === 'all' ? true : filter === 'pending' ? !t.paid : t.type === filter,
    );
    const groups = new Map<string, Transaction[]>();
    for (const t of filtered) {
      const g = groups.get(t.date) ?? [];
      g.push(t);
      groups.set(t.date, g);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([date, data]) => ({ date, data }));
  }, [list, filter]);

  const newEntry = () =>
    router.push({
      pathname: '/transaction-form',
      params: month === currentMonth() ? {} : { date: `${month}-01` },
    });

  return (
    <View style={styles.flex}>
      <Animated.View style={[styles.flex, swipe.style]} {...swipe.handlers}>
        <SectionList
          sections={sections}
          keyExtractor={(t) => t.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={[styles.content, wide ? styles.contentWide : { paddingBottom: 96 + insets.bottom }]}
          ListHeaderComponent={
            <View style={styles.header}>
              <TourTarget id="month-switcher">
                <MonthSwitcher month={month} onChange={setMonth} />
              </TourTarget>
              <View style={styles.summary}>
                <SummaryBox label={s.common.incomes} value={summary.income} color={theme.finance.income} icon="arrow-top-right" />
                <SummaryBox label={s.common.expenses} value={summary.expense} color={theme.finance.expense} icon="arrow-bottom-left" />
                <SummaryBox label={s.common.balance} value={summary.income - summary.expense} color={theme.colors.onSurface} icon="scale-balance" />
              </View>
              <SegmentedButtons
                value={filter}
                onValueChange={(v) => setFilter(v as Filter)}
                density="small"
                buttons={[
                  { value: 'all', label: s.transactions.all },
                  { value: 'income', label: s.common.incomes },
                  { value: 'expense', label: s.common.expenses },
                  { value: 'pending', label: s.transactions.pending },
                ]}
              />
            </View>
          }
          renderSectionHeader={({ section }) => (
            <Text variant="labelLarge" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
              {f.dayLabel(section.date, todayIso(), yesterdayIso())}
              {section.date > todayIso() ? `  ·  ${s.transactions.forecast}` : ''}
            </Text>
          )}
          renderItem={({ item, index, section }) => (
            <View
              style={[
                styles.card,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
                index === 0 && styles.cardTop,
                index === section.data.length - 1 && styles.cardBottom,
                index > 0 && styles.noTopBorder,
              ]}>
              {index > 0 && <Divider style={styles.divider} />}
              <TransactionItem
                transaction={item}
                category={item.categoryId ? byId.get(item.categoryId) : undefined}
                onPress={() => router.push({ pathname: '/transaction-form', params: { id: item.id } })}
                onTogglePaid={() => void setPaid(item, !item.paid)}
              />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-text-outline"
              title={filter === 'all' ? s.transactions.emptyTitle : s.transactions.emptyFilteredTitle}
              description={filter === 'all' ? s.transactions.emptyText : s.transactions.emptyFilteredText}>
              {filter === 'all' && (
                <Button mode="contained-tonal" icon="plus" onPress={newEntry} style={styles.emptyBtn}>
                  {s.transactions.add}
                </Button>
              )}
            </EmptyState>
          }
        />
      </Animated.View>
      {/* No menu lateral já existe o botão "Novo lançamento". */}
      {!wide && (
        <FAB
          icon="plus"
          color={theme.colors.onPrimary}
          style={[styles.fab, { bottom: 16 + insets.bottom, backgroundColor: theme.colors.primary }]}
          onPress={newEntry}
          accessibilityLabel={s.tabs.newEntry}
        />
      )}
    </View>
  );
}

function SummaryBox({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: 'arrow-top-right' | 'arrow-bottom-left' | 'scale-balance';
}) {
  const theme = useAppTheme();
  const { f } = useI18n();
  return (
    <View style={[styles.box, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <View style={styles.boxLabel}>
        <MaterialCommunityIcons name={icon} size={14} color={color} />
        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {label}
        </Text>
      </View>
      <Text variant="titleSmall" numberOfLines={1} adjustsFontSizeToFit style={[styles.boxValue, moneyText, { color }]}>
        {f.money(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  contentWide: { maxWidth: 880, padding: 28, paddingBottom: 40 },
  header: { gap: 12, marginBottom: 4 },
  summary: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, borderRadius: 16, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 12, gap: 4 },
  boxLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  boxValue: { fontWeight: '700' },
  sectionTitle: { marginTop: 18, marginBottom: 6, marginLeft: 4, fontWeight: '600' },
  card: { borderLeftWidth: 1, borderRightWidth: 1, overflow: 'hidden' },
  cardTop: { borderTopWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  cardBottom: { borderBottomWidth: 1, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  noTopBorder: { borderTopWidth: 0 },
  divider: { marginLeft: 68 },
  emptyBtn: { marginTop: 8 },
  fab: { position: 'absolute', right: 16 },
});
