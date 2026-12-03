import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Divider, Text, TouchableRipple } from 'react-native-paper';

import { useAuth } from '@/auth/auth-context';
import { AndroidAppBanner } from '@/components/android-app';
import { AppUpdateBanner, AppUpdateDialog } from '@/components/app-update';
import { CategoryIcon } from '@/components/category-icon';
import { EmptyState } from '@/components/empty-state';
import { TransactionItem } from '@/components/transaction-item';
import { listCategories } from '@/domain/categories';
import { ensureRecurringForMonth } from '@/domain/recurring';
import { monthTransactions, recentTransactions, setPaid, summarize } from '@/domain/transactions';
import type { Category } from '@/domain/types';
import { useLiveQuery } from '@/db/use-live-query';
import { useSyncState } from '@/sync/sync-manager';
import { TourTarget } from '@/tour/tour';
import { moneyText } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { currentMonth } from '@/utils/dates';
import { isAndroidBrowser, useAndroidApk } from '@/utils/android-app';
import { useAppUpdate } from '@/utils/app-update';
import { useLayout } from '@/utils/layout';
import { useI18n, type Dict } from '@/i18n';

const BANNER_KEY = 'mycash.apkBannerDismissed';

function bannerDismissed(): boolean {
  try {
    return localStorage.getItem(BANNER_KEY) === '1';
  } catch {
    return false;
  }
}

function greeting(s: Dict): string {
  const h = new Date().getHours();
  return h < 12 ? s.home.morning : h < 18 ? s.home.afternoon : s.home.evening;
}

export default function HomeScreen() {
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const { user } = useAuth();
  const month = currentMonth();
  const sync = useSyncState();
  const apk = useAndroidApk();
  const { twoColumns } = useLayout();
  const [hideBanner, setHideBanner] = useState(() => !isAndroidBrowser() || bannerDismissed());
  // App Android instalado: aviso de versão nova (até a pessoa dispensar aquela versão).
  const appUpdate = useAppUpdate();
  const [updating, setUpdating] = useState(false);
  const update = appUpdate.status === 'available' ? appUpdate.update : null;

  useEffect(() => {
    void ensureRecurringForMonth(month);
  }, [month, sync.lastSyncedAt]);

  const { data: list = [] } = useLiveQuery(() => monthTransactions(month), [month], ['transactions']);
  const { data: recent = [] } = useLiveQuery(() => recentTransactions(5), [], ['transactions']);
  const { data: categories = [] } = useLiveQuery(() => listCategories(true), [], ['categories']);
  const byId = useMemo(() => new Map<string, Category>(categories.map((c) => [c.id, c])), [categories]);

  const sum = summarize(list);
  const pending = list.filter((t) => !t.paid).sort((a, b) => (a.date < b.date ? -1 : 1));
  const toPay = pending.filter((t) => t.type === 'expense').reduce((n, t) => n + t.amountCents, 0);
  const toReceive = pending.filter((t) => t.type === 'income').reduce((n, t) => n + t.amountCents, 0);

  const byCategory = useMemo(() => {
    const totals = new Map<string, number>();
    for (const t of list) {
      if (t.type !== 'expense') continue;
      const k = t.categoryId ?? '';
      totals.set(k, (totals.get(k) ?? 0) + t.amountCents);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [list]);
  const maxCat = byCategory[0]?.[1] ?? 0;

  const open = (id: string) => router.push({ pathname: '/transaction-form', params: { id } });
  const card = { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant };

  return (
    <ScrollView contentContainerStyle={[styles.container, twoColumns && styles.containerWide]}>
      {update && appUpdate.dismissed !== update.builtAt && (
        <AppUpdateBanner update={update} onUpdate={() => setUpdating(true)} />
      )}
      {update && <AppUpdateDialog update={update} visible={updating} onDismiss={() => setUpdating(false)} />}
      {apk && !hideBanner && (
        <AndroidAppBanner
          info={apk}
          onDismiss={() => {
            setHideBanner(true);
            try {
              localStorage.setItem(BANNER_KEY, '1');
            } catch {
              // sem armazenamento: o aviso volta no próximo acesso
            }
          }}
        />
      )}
      {/* Computador: resumo à esquerda, categorias e últimos lançamentos à direita */}
      <View style={twoColumns ? styles.columns : styles.stack}>
        <View style={twoColumns ? styles.colMain : styles.stack}>
          <View>
            <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
              {greeting(s)},
            </Text>
            <Text variant="headlineSmall" style={styles.bold}>
              {user?.name.split(' ')[0]}
            </Text>
          </View>

          {/* Saldo do mês */}
          <TourTarget id="home-balance">
            <View style={[styles.hero, { backgroundColor: theme.finance.hero }]}>
              <View style={[styles.blob, styles.blobA, { backgroundColor: theme.finance.heroAccent }]} />
              <View style={[styles.blob, styles.blobB, { backgroundColor: theme.finance.heroAccent }]} />
              <View style={[styles.ring, { borderColor: theme.finance.heroBox }]} />
              <Text variant="labelLarge" style={{ color: theme.finance.onHeroMuted }}>
                {s.home.forecast(f.month(month))}
              </Text>
              <Text variant="displaySmall" style={[styles.heroValue, moneyText, { color: theme.finance.onHero }]} numberOfLines={1} adjustsFontSizeToFit>
                {f.money(sum.income - sum.expense)}
              </Text>
              <Text variant="bodySmall" style={{ color: theme.finance.onHeroMuted }}>
                {s.home.realized(f.money(sum.incomeDone - sum.expenseDone))}
              </Text>
              <View style={styles.heroRow}>
                <View style={[styles.heroBox, { backgroundColor: theme.finance.heroBox }]}>
                  <View style={styles.heroLabel}>
                    <MaterialCommunityIcons name="arrow-up-circle" size={16} color={theme.finance.heroIncome} />
                    <Text variant="labelMedium" style={{ color: theme.finance.onHeroMuted }}>
                      {s.common.incomes}
                    </Text>
                  </View>
                  <Text variant="titleMedium" style={[styles.bold, moneyText, { color: theme.finance.onHero }]} numberOfLines={1} adjustsFontSizeToFit>
                    {f.money(sum.income)}
                  </Text>
                </View>
                <View style={[styles.heroBox, { backgroundColor: theme.finance.heroBox }]}>
                  <View style={styles.heroLabel}>
                    <MaterialCommunityIcons name="arrow-down-circle" size={16} color={theme.finance.heroExpense} />
                    <Text variant="labelMedium" style={{ color: theme.finance.onHeroMuted }}>
                      {s.common.expenses}
                    </Text>
                  </View>
                  <Text variant="titleMedium" style={[styles.bold, moneyText, { color: theme.finance.onHero }]} numberOfLines={1} adjustsFontSizeToFit>
                    {f.money(sum.expense)}
                  </Text>
                </View>
              </View>
            </View>
          </TourTarget>

          {/* Atalhos */}
          <View style={styles.actions}>
            <TourTarget id="home-new-expense" style={styles.flex}>
              <QuickAction
                icon="arrow-bottom-left"
                label={s.home.newExpense}
                color={theme.finance.expense}
                bg={theme.finance.expenseContainer}
                onPress={() => router.push({ pathname: '/transaction-form', params: { type: 'expense' } })}
              />
            </TourTarget>
            <QuickAction
              icon="arrow-top-right"
              label={s.home.newIncome}
              color={theme.finance.income}
              bg={theme.finance.incomeContainer}
              onPress={() => router.push({ pathname: '/transaction-form', params: { type: 'income' } })}
            />
          </View>

          {/* Pendências */}
          {pending.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text variant="titleMedium" style={styles.bold}>
                  {s.home.pendingTitle}
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {toPay > 0 ? s.home.toPay(f.money(toPay)) : ''}
                  {toPay > 0 && toReceive > 0 ? ' · ' : ''}
                  {toReceive > 0 ? s.home.toReceive(f.money(toReceive)) : ''}
                </Text>
              </View>
              <View style={[styles.card, card]}>
                {pending.slice(0, 5).map((t, i) => (
                  <View key={t.id}>
                    {i > 0 && <Divider style={styles.divider} />}
                    <TransactionItem
                      transaction={t}
                      category={t.categoryId ? byId.get(t.categoryId) : undefined}
                      onPress={() => open(t.id)}
                      onTogglePaid={() => void setPaid(t, true)}
                      showDate
                    />
                  </View>
                ))}
              </View>
              {pending.length > 5 && (
                <Button compact onPress={() => router.push('/transactions')} style={styles.more}>
                  {s.home.seeAllPending(pending.length)}
                </Button>
              )}
            </View>
          )}
        </View>
        <View style={twoColumns ? styles.colSide : styles.stack}>
          {/* {s.home.byCategory} */}
          {byCategory.length > 0 && (
            <View style={styles.section}>
              <Text variant="titleMedium" style={styles.bold}>
                {s.home.byCategory}
              </Text>
              <View style={[styles.card, card, styles.cardPad]}>
                {byCategory.map(([catId, total]) => {
                  const cat = byId.get(catId);
                  const color = cat?.color ?? theme.colors.outline;
                  return (
                    <View key={catId || 'none'} style={styles.catRow}>
                      <CategoryIcon icon={cat?.icon} color={cat?.color} size={34} />
                      <View style={styles.flex}>
                        <View style={styles.catTop}>
                          <Text variant="bodyMedium" numberOfLines={1} style={styles.flex}>
                            {cat?.name ?? s.common.noCategory}
                          </Text>
                          <Text variant="bodyMedium" style={[styles.bold, moneyText]}>
                            {f.money(total)}
                          </Text>
                        </View>
                        <View style={[styles.track, { backgroundColor: theme.colors.surfaceVariant }]}>
                          <View style={[styles.bar, { backgroundColor: color, width: `${Math.max(4, (total / maxCat) * 100)}%` }]} />
                        </View>
                        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          {s.home.ofExpenses(Math.round((total / sum.expense) * 100))}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* {s.home.latest} */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text variant="titleMedium" style={styles.bold}>
                {s.home.latest}
              </Text>
              {recent.length > 0 && (
                <Button compact onPress={() => router.push('/transactions')}>
                  {s.home.seeAll}
                </Button>
              )}
            </View>
            {recent.length === 0 ? (
              <View style={[styles.card, card]}>
                <EmptyState
                  icon="wallet-plus-outline"
                  title={s.home.emptyTitle}
                  description={s.home.emptyText}
                />
              </View>
            ) : (
              <View style={[styles.card, card]}>
                {recent.map((t, i) => (
                  <View key={t.id}>
                    {i > 0 && <Divider style={styles.divider} />}
                    <TransactionItem
                      transaction={t}
                      category={t.categoryId ? byId.get(t.categoryId) : undefined}
                      onPress={() => open(t.id)}
                      showDate
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function QuickAction({ icon, label, color, bg, onPress }: { icon: IconName; label: string; color: string; bg: string; onPress: () => void }) {
  const theme = useAppTheme();
  return (
    <TouchableRipple
      onPress={onPress}
      accessibilityRole="button"
      borderless
      style={[styles.action, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <View style={styles.actionInner}>
        <View style={[styles.actionIcon, { backgroundColor: bg }]}>
          <MaterialCommunityIcons name={icon} size={20} color={color} />
        </View>
        <Text variant="titleSmall" style={styles.bold}>
          {label}
        </Text>
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  containerWide: { maxWidth: 1200, padding: 28, gap: 20 },
  stack: { gap: 16 },
  columns: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  colMain: { flex: 11, gap: 18, minWidth: 0 },
  colSide: { flex: 10, gap: 18, minWidth: 0 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  hero: { borderRadius: 28, padding: 20, gap: 4, overflow: 'hidden' },
  heroValue: { fontWeight: '800', letterSpacing: -0.5 },
  blob: { position: 'absolute', borderRadius: 999, opacity: 0.5 },
  blobA: { width: 200, height: 200, top: -110, right: -50 },
  blobB: { width: 120, height: 120, top: -40, right: -80, opacity: 0.3 },
  ring: { position: 'absolute', width: 260, height: 260, borderRadius: 130, borderWidth: 24, bottom: -170, left: -90 },
  heroRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  heroBox: { flex: 1, borderRadius: 18, padding: 12, gap: 2 },
  heroLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, borderRadius: 20, borderWidth: 1 },
  actionInner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  actionIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  cardPad: { padding: 16, gap: 14 },
  divider: { marginLeft: 68 },
  more: { alignSelf: 'center' },
  catRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  catTop: { flexDirection: 'row', gap: 8 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
  bar: { height: 8, borderRadius: 4 },
});
