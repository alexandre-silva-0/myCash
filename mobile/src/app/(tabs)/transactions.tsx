import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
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
import { useAppTheme } from '@/theme/use-app-theme';
import { currentMonth, dayLabel, todayIso } from '@/utils/dates';
import { formatMoney } from '@/utils/format';

type Filter = 'all' | 'income' | 'expense' | 'pending';

export default function TransactionsScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(currentMonth());
  const [filter, setFilter] = useState<Filter>('all');
  const sync = useSyncState();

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
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}
        ListHeaderComponent={
          <View style={styles.header}>
            <MonthSwitcher month={month} onChange={setMonth} />
            <View style={styles.summary}>
              <SummaryBox label="Receitas" value={summary.income} color={theme.finance.income} bg={theme.finance.incomeContainer} icon="↑" />
              <SummaryBox label="Despesas" value={summary.expense} color={theme.finance.expense} bg={theme.finance.expenseContainer} icon="↓" />
              <SummaryBox
                label="Saldo"
                value={summary.income - summary.expense}
                color={theme.colors.primary}
                bg={theme.colors.primaryContainer}
                icon="="
              />
            </View>
            <SegmentedButtons
              value={filter}
              onValueChange={(v) => setFilter(v as Filter)}
              density="small"
              buttons={[
                { value: 'all', label: 'Todos' },
                { value: 'income', label: 'Receitas' },
                { value: 'expense', label: 'Despesas' },
                { value: 'pending', label: 'Pendentes' },
              ]}
            />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="labelLarge" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
            {dayLabel(section.date)}
            {section.date > todayIso() ? '  ·  previsto' : ''}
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
            title={filter === 'all' ? 'Nenhum lançamento neste mês' : 'Nada por aqui'}
            description={filter === 'all' ? 'Adicione receitas e despesas para acompanhar seu mês.' : 'Nenhum lançamento com esse filtro.'}>
            {filter === 'all' && (
              <Button mode="contained-tonal" icon="plus" onPress={newEntry} style={styles.emptyBtn}>
                Adicionar lançamento
              </Button>
            )}
          </EmptyState>
        }
      />
      <FAB icon="plus" style={[styles.fab, { bottom: 16 + insets.bottom }]} onPress={newEntry} accessibilityLabel="Novo lançamento" />
    </View>
  );
}

function SummaryBox({ label, value, color, bg, icon }: { label: string; value: number; color: string; bg: string; icon: string }) {
  return (
    <View style={[styles.box, { backgroundColor: bg }]}>
      <Text variant="labelMedium" style={{ color }}>
        {icon} {label}
      </Text>
      <Text variant="titleSmall" numberOfLines={1} adjustsFontSizeToFit style={[styles.boxValue, { color }]}>
        {formatMoney(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { gap: 12, marginBottom: 4 },
  summary: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  boxValue: { fontWeight: '700' },
  sectionTitle: { marginTop: 16, marginBottom: 6, marginLeft: 4 },
  card: { borderLeftWidth: 1, borderRightWidth: 1, overflow: 'hidden' },
  cardTop: { borderTopWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  cardBottom: { borderBottomWidth: 1, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  noTopBorder: { borderTopWidth: 0 },
  divider: { marginLeft: 68 },
  emptyBtn: { marginTop: 8 },
  fab: { position: 'absolute', right: 16 },
});
