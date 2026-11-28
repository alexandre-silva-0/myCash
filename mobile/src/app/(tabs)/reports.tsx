import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SegmentedButtons, Text } from 'react-native-paper';

import { CategoryIcon } from '@/components/category-icon';
import { ColumnChart, Legend, SegmentedBar } from '@/components/charts';
import { EmptyState } from '@/components/empty-state';
import { MonthSwitcher } from '@/components/month-switcher';
import { listCategories } from '@/domain/categories';
import { ensureRecurringForMonth } from '@/domain/recurring';
import { categoryTotals, committedMonths, monthlyTotals } from '@/domain/reports';
import { monthTransactions, summarize } from '@/domain/transactions';
import type { Category, EntryType } from '@/domain/types';
import { useLiveQuery } from '@/db/use-live-query';
import { useSyncState } from '@/sync/sync-manager';
import { moneyText } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { useI18n } from '@/i18n';
import { addMonths, currentMonth } from '@/utils/dates';
import { useLayout } from '@/utils/layout';

const MAX_PARTS = 6;

export default function ReportsScreen() {
  const theme = useAppTheme();
  const { s: t, f } = useI18n();
  const sync = useSyncState();
  const [month, setMonth] = useState(currentMonth());
  const [catType, setCatType] = useState<EntryType>('expense');
  const { twoColumns } = useLayout();
  const [selHistory, setSelHistory] = useState<string | null>(null);
  const [selFuture, setSelFuture] = useState<string | null>(null);

  useEffect(() => {
    void ensureRecurringForMonth(month);
  }, [month, sync.lastSyncedAt]);

  const tables = ['transactions', 'recurringRules'] as const;
  const { data: list = [] } = useLiveQuery(() => monthTransactions(month), [month], ['transactions']);
  const { data: cats = [] } = useLiveQuery(() => categoryTotals(month, catType), [month, catType], ['transactions']);
  const { data: history = [] } = useLiveQuery(() => monthlyTotals(month, 12), [month], ['transactions']);
  const { data: future = [] } = useLiveQuery(() => committedMonths(addMonths(currentMonth(), 1), 6), [], [...tables]);
  const { data: categories = [] } = useLiveQuery(() => listCategories(true), [], ['categories']);
  const byId = useMemo(() => new Map<string, Category>(categories.map((c) => [c.id, c])), [categories]);

  const s = summarize(list);
  const toPay = s.expense - s.expenseDone;
  const toReceive = s.income - s.incomeDone;
  const c = theme.finance.chart;
  const card = [styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }];
  const muted = { color: theme.colors.onSurfaceVariant };

  // Partes da barra: as 6 maiores categorias; o resto vira "Outras".
  const catTotal = cats.reduce((n, x) => n + x.total, 0);
  const parts = cats.slice(0, MAX_PARTS).map((x) => ({
    key: x.categoryId ?? 'none',
    value: x.total,
    color: (x.categoryId && byId.get(x.categoryId)?.color) || theme.colors.outline,
  }));
  const rest = cats.slice(MAX_PARTS).reduce((n, x) => n + x.total, 0);
  if (rest > 0) parts.push({ key: 'rest', value: rest, color: theme.colors.outline });

  const histSel = history.find((h) => h.month === (selHistory ?? month)) ?? history[history.length - 1];
  const futSel = future.find((f) => f.month === selFuture) ?? future[0];

  return (
    <ScrollView contentContainerStyle={[styles.container, twoColumns && styles.containerWide]}>
      <MonthSwitcher month={month} onChange={setMonth} />

      {/* Resumo do mês */}
      <View style={styles.kpis}>
        <View style={[styles.kpi, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <View style={styles.kpiLabel}>
            <MaterialCommunityIcons name="arrow-top-right" size={14} color={theme.finance.income} />
            <Text variant="labelMedium" style={muted}>
              {t.common.incomes}
            </Text>
          </View>
          <Text variant="titleMedium" style={[styles.bold, moneyText]} numberOfLines={1} adjustsFontSizeToFit>
            {f.money(s.income)}
          </Text>
          <Text variant="labelSmall" style={muted}>
            {toReceive > 0 ? t.home.toReceive(f.money(toReceive)) : t.reports.allReceived}
          </Text>
        </View>
        <View style={[styles.kpi, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <View style={styles.kpiLabel}>
            <MaterialCommunityIcons name="arrow-bottom-left" size={14} color={theme.finance.expense} />
            <Text variant="labelMedium" style={muted}>
              {t.common.expenses}
            </Text>
          </View>
          <Text variant="titleMedium" style={[styles.bold, moneyText]} numberOfLines={1} adjustsFontSizeToFit>
            {f.money(s.expense)}
          </Text>
          <Text variant="labelSmall" style={muted}>
            {toPay > 0 ? t.home.toPay(f.money(toPay)) : t.reports.allPaid}
          </Text>
        </View>
      </View>
      <View style={[styles.balance, { backgroundColor: theme.colors.primaryContainer }]}>
        <View style={styles.flex}>
          <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
            {t.reports.monthForecast}
          </Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onPrimaryContainer }}>
            {t.reports.fixedVariable(f.money(s.fixed), f.money(s.variable))}
          </Text>
        </View>
        <Text variant="titleLarge" style={[styles.bold, moneyText, { color: theme.colors.onPrimaryContainer }]}>
          {f.money(s.income - s.expense)}
        </Text>
      </View>

      {/* Computador: categorias à esquerda, gráficos à direita */}
      <View style={twoColumns ? styles.columns : styles.stack}>
        <View style={twoColumns ? styles.col : styles.stack}>
          {/* Por categoria */}
          <View style={card}>
            <View style={styles.cardHeader}>
              <Text variant="titleMedium" style={styles.bold}>
                  {t.reports.byCategory}
                </Text>
            </View>
            <SegmentedButtons
              value={catType}
              onValueChange={(v) => setCatType(v as EntryType)}
              density="small"
              buttons={[
                { value: 'expense', label: t.common.expenses },
                { value: 'income', label: t.common.incomes },
              ]}
            />
            {cats.length === 0 ? (
              <EmptyState icon="chart-donut" title={t.reports.noEntries} description={t.reports.nothingIn(f.month(month))} />
            ) : (
              <>
                <SegmentedBar parts={parts} />
                <View style={styles.rows}>
                  {cats.map((x) => {
                    const cat = x.categoryId ? byId.get(x.categoryId) : undefined;
                    const pct = catTotal > 0 ? x.total / catTotal : 0;
                    return (
                      <View key={x.categoryId ?? 'none'} style={styles.catRow}>
                        <CategoryIcon icon={cat?.icon} color={cat?.color} size={34} />
                        <View style={styles.flex}>
                          <View style={styles.catTop}>
                            <Text variant="bodyMedium" numberOfLines={1} style={styles.flex}>
                              {cat?.name ?? t.common.noCategory}
                            </Text>
                            <Text variant="bodyMedium" style={styles.bold}>
                              {f.money(x.total)}
                            </Text>
                          </View>
                          <View style={[styles.track, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <View
                              style={[
                                styles.meter,
                                { width: `${Math.max(2, pct * 100)}%`, backgroundColor: cat?.color ?? theme.colors.outline },
                              ]}
                            />
                          </View>
                          <Text variant="labelSmall" style={muted}>
                            {t.reports.share(Math.round(pct * 100), x.count)}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        </View>
        <View style={twoColumns ? styles.col : styles.stack}>
          {/* Evolução */}
          <View style={card}>
            <View style={styles.cardHeader}>
              <Text variant="titleMedium" style={styles.bold}>
                  {t.reports.last12}
                </Text>
              <Legend
                series={[
                  { label: t.common.incomes, color: c.income },
                  { label: t.common.expenses, color: c.expense },
                ]}
              />
            </View>
            <ColumnChart
              mode="grouped"
              series={[
                { label: t.common.incomes, color: c.income },
                  { label: t.common.expenses, color: c.expense },
              ]}
              columns={history.map((h) => ({ key: h.month, label: f.monthShort(h.month), values: [h.income, h.expense] }))}
              selected={histSel?.month ?? null}
              onSelect={setSelHistory}
            />
            {histSel && (
              <View style={[styles.detail, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Text variant="labelLarge" style={styles.bold}>
                  {f.month(histSel.month)}
                </Text>
                <View style={styles.detailRow}>
                  <DetailValue label={t.common.incomes} value={histSel.income} color={c.income} />
                  <DetailValue label={t.common.expenses} value={histSel.expense} color={c.expense} />
                  <DetailValue label={t.common.balance} value={histSel.income - histSel.expense} />
                </View>
              </View>
            )}
          </View>

          {/* Comprometido */}
          <View style={card}>
            <View style={styles.cardHeader}>
              <View style={styles.flex}>
                <Text variant="titleMedium" style={styles.bold}>
                    {t.reports.committed}
                  </Text>
                <Text variant="bodySmall" style={muted}>
                  {t.reports.committedSub}
                </Text>
              </View>
              <Legend
                series={[
                  { label: t.reports.fixed, color: c.fixed },
                  { label: t.reports.installments, color: c.installments },
                ]}
              />
            </View>
            {future.every((f) => f.fixed + f.installments === 0) ? (
              <EmptyState
                icon="calendar-check-outline"
                title={t.reports.nothingCommitted}
              description={t.reports.nothingCommittedText}>
                <Text variant="labelLarge" style={{ color: theme.colors.primary }} onPress={() => router.push('/recurring')}>
                  {t.reports.addFixed}
                </Text>
              </EmptyState>
            ) : (
              <>
                <ColumnChart
                  mode="stacked"
                  series={[
                    { label: t.reports.fixed, color: c.fixed },
                  { label: t.reports.installments, color: c.installments },
                  ]}
                  columns={future.map((m) => ({ key: m.month, label: f.monthShort(m.month), values: [m.fixed, m.installments] }))}
                  selected={futSel?.month ?? null}
                  onSelect={setSelFuture}
                  height={120}
                />
                {futSel && (
                  <View style={[styles.detail, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Text variant="labelLarge" style={styles.bold}>
                      {f.month(futSel.month)}
                    </Text>
                    <View style={styles.detailRow}>
                      <DetailValue label={t.reports.fixed} value={futSel.fixed} color={c.fixed} />
                      <DetailValue label={t.reports.installments} value={futSel.installments} color={c.installments} />
                      <DetailValue label={t.reports.leftover} value={futSel.income - futSel.fixed - futSel.installments} />
                    </View>
                    <Text variant="labelSmall" style={muted}>
                      {t.reports.leftoverNote(f.money(futSel.income))}
                    </Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function DetailValue({ label, value, color }: { label: string; value: number; color?: string }) {
  const theme = useAppTheme();
  const { f } = useI18n();
  return (
    <View style={styles.flex}>
      <View style={styles.detailLabel}>
        {color && <View style={[styles.dot, { backgroundColor: color }]} />}
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {label}
        </Text>
      </View>
      <Text variant="titleSmall" style={[styles.bold, moneyText]} numberOfLines={1} adjustsFontSizeToFit>
        {f.money(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  containerWide: { maxWidth: 1200, padding: 28, gap: 18 },
  stack: { gap: 14 },
  columns: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  col: { flex: 1, gap: 18, minWidth: 0 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  kpis: { flexDirection: 'row', gap: 10 },
  kpi: { flex: 1, borderRadius: 18, borderWidth: 1, padding: 14, gap: 2 },
  kpiLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 14 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  rows: { gap: 14 },
  catRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  catTop: { flexDirection: 'row', gap: 8 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
  meter: { height: 8, borderRadius: 4 },
  detail: { borderRadius: 14, padding: 12, gap: 8 },
  detailRow: { flexDirection: 'row', gap: 8 },
  detailLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 2 },
});
