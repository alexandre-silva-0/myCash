import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Chip,
  Dialog,
  HelperText,
  IconButton,
  Portal,
  SegmentedButtons,
  Snackbar,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';

import { BigAmountInput } from '@/components/big-amount-input';
import { CategoryPicker } from '@/components/category-picker';
import { DateInput } from '@/components/date-input';
import { DescriptionInput } from '@/components/description-input';
import { MoneyInput } from '@/components/money-input';
import { QuickCategoryDialog } from '@/components/quick-category-dialog';
import { listCategories } from '@/domain/categories';
import { createRule, endRuleFrom } from '@/domain/recurring';
import { categoryUsageRank } from '@/domain/reports';
import {
  createInstallments,
  createSingle,
  deleteTransaction,
  hourlyAmount,
  splitInstallments,
  updateTransaction,
  type EditScope,
  type EntryInput,
} from '@/domain/transactions';
import type { Category, EntryType, Transaction } from '@/domain/types';
import { getRecord } from '@/db/repository';
import { useLiveQuery } from '@/db/use-live-query';
import { parseHours, useI18n, usePreferences } from '@/i18n';
import { useAppTheme } from '@/theme/use-app-theme';
import { TourTarget, useTour } from '@/tour/tour';
import { addMonths, closingMonthOf, dayOf, monthOf, todayIso } from '@/utils/dates';
import { closeScreen } from '@/utils/navigation';

type Mode = 'single' | 'installments' | 'recurring' | 'hourly';

const INSTALLMENT_SHORTCUTS = [2, 3, 6, 10, 12];
const REPEAT_SHORTCUTS = [3, 5, 6, 12];
const MAX_REPEAT_MONTHS = 120;

export default function TransactionFormScreen() {
  const theme = useAppTheme();
  const { s, f, lang } = useI18n();
  const { prefs } = usePreferences();
  const tour = useTour();
  const params = useLocalSearchParams<{ id?: string; type?: EntryType; date?: string }>();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [tx, setTx] = useState<Transaction | null>(null);
  const [loaded, setLoaded] = useState(!params.id);

  const [type, setType] = useState<EntryType>(params.type ?? 'expense');
  const [mode, setMode] = useState<Mode>('single');
  const [description, setDescription] = useState('');
  const [cents, setCents] = useState(0);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(params.date ?? todayIso());
  const [paid, setPaid] = useState(true);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [installments, setInstallments] = useState(2);
  // Recorrente: null = sem data para acabar; N = repete por N meses (ex.: seguro-desemprego 5x).
  const [repeatMonths, setRepeatMonths] = useState<number | null>(null);
  // Receita por hora: horas digitadas ("12h30") e valor da hora (padrão: o dos Ajustes).
  const [hoursText, setHoursText] = useState('');
  const [rateCents, setRateCents] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [askScope, setAskScope] = useState<null | 'save' | 'delete'>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newCategory, setNewCategory] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [snack, setSnack] = useState<string | null>(null);

  useEffect(() => {
    if (!params.id) return;
    getRecord<Transaction>('transactions', params.id).then((t) => {
      if (t) {
        setTx(t);
        setType(t.type);
        setDescription(t.description);
        setCents(t.amountCents);
        setCategoryId(t.categoryId);
        setDate(t.date);
        setPaid(t.paid);
        setNotes(t.notes ?? '');
        setShowNotes(!!t.notes);
        if (t.workedMinutes && t.hourlyRateCents) {
          const h = Math.floor(t.workedMinutes / 60);
          const m = t.workedMinutes % 60;
          setHoursText(m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`);
          setRateCents(t.hourlyRateCents);
        }
      }
      setLoaded(true);
    });
  }, [params.id]);

  const { data: allCategories = [] } = useLiveQuery(() => listCategories(true), [], ['categories']);
  const { data: usage } = useLiveQuery(() => categoryUsageRank(type), [type], ['transactions']);
  const byId = useMemo(() => new Map<string, Category>(allCategories.map((c) => [c.id, c])), [allCategories]);
  // Mais usadas nos últimos 90 dias primeiro, depois em ordem alfabética.
  const categories = useMemo(
    () =>
      allCategories
        .filter((c) => c.type === type && (!c.archived || c.id === categoryId))
        .sort((a, b) => (usage?.get(b.id) ?? 0) - (usage?.get(a.id) ?? 0) || a.name.localeCompare(b.name, f.locale)),
    [allCategories, type, categoryId, usage, f.locale],
  );

  const income = type === 'income';
  const accent = income ? theme.finance.income : theme.finance.expense;
  const onAccent = theme.dark ? theme.colors.background : '#FFFFFF';
  // Chip escolhido com a cor da receita/despesa (o padrão do tema quase não difere do não escolhido).
  const chipStyle = (on: boolean) =>
    on ? { backgroundColor: income ? theme.finance.incomeContainer : theme.finance.expenseContainer } : undefined;
  const isInstallment = !!tx?.installmentGroupId;
  const isRecurring = !!tx?.recurringId;
  const hourly = income && (tx ? !!tx.workedMinutes : mode === 'hourly');
  const rate = rateCents ?? prefs?.hourlyRateCents ?? 0;
  const minutes = parseHours(hoursText);
  const hourlyTotal = minutes && rate > 0 ? hourlyAmount(minutes, rate) : 0;
  const shownCents = hourly ? hourlyTotal : cents;
  const clearError = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));

  function changeType(t: EntryType) {
    setType(t);
    setCategoryId(null);
    if (t === 'income' && mode === 'installments') setMode('single');
    if (t === 'expense' && mode === 'hourly') setMode('single');
  }

  function validate(): EntryInput | null {
    const e: Record<string, string> = {};
    if (hourly) {
      if (!minutes) e.hours = s.form.hoursError;
      if (rate <= 0) e.rate = s.form.hourlyRateError;
    } else if (cents <= 0) e.amount = s.common.enterAmount;
    if (!description.trim()) e.description = s.common.enterDescription;
    if (!categoryId) e.category = s.common.chooseCategory;
    if (!date) e.date = s.common.enterValidDate;
    if (mode === 'installments' && (installments < 2 || installments > 48)) e.installments = s.form.installmentsRange;
    if (mode === 'recurring' && repeatMonths !== null && (repeatMonths < 2 || repeatMonths > MAX_REPEAT_MONTHS))
      e.repeat = s.form.repeatRange(MAX_REPEAT_MONTHS);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      if (e.amount || e.hours) scrollRef.current?.scrollTo({ y: 0, animated: true });
      return null;
    }
    return {
      type,
      description: description.trim(),
      amountCents: hourly ? hourlyTotal : cents,
      categoryId,
      date: date!,
      paid,
      notes: notes.trim() || null,
      workedMinutes: hourly ? minutes : null,
      hourlyRateCents: hourly ? rate : null,
    };
  }

  async function persist(input: EntryInput, scope?: EditScope) {
    if (tx) await updateTransaction(tx, input, scope ?? 'one');
    else if (mode === 'installments') await createInstallments(input, installments);
    else if (mode === 'recurring')
      await createRule(
        {
          type,
          description: input.description,
          amountCents: input.amountCents,
          categoryId: input.categoryId,
          dayOfMonth: dayOf(input.date),
          startMonth: monthOf(input.date),
          endMonth: repeatMonths === null ? null : addMonths(monthOf(input.date), repeatMonths - 1),
        },
        { date: input.date, paid: input.paid, notes: input.notes },
      );
    else await createSingle(input);
  }

  async function save(scope?: EditScope, again = false) {
    const input = validate();
    if (!input) return;
    if (tx && isInstallment && !scope) {
      setAskScope('save');
      return;
    }
    setAskScope(null);
    setSaving(true);
    try {
      await persist(input, scope);
      if (!again) {
        closeScreen();
        return;
      }
      // "Adicionar e lançar outro": mantém tipo, data, forma e valor da hora; limpa o resto.
      setSavedCount((n) => n + 1);
      setSnack(s.form.added(input.description, f.money(input.amountCents)));
      setCents(0);
      setHoursText('');
      setDescription('');
      setCategoryId(null);
      setNotes('');
      setShowNotes(false);
      setErrors({});
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } finally {
      setSaving(false);
    }
  }

  async function remove(scope: EditScope | 'endRule') {
    if (!tx) return;
    setAskScope(null);
    setConfirmDelete(false);
    if (scope === 'endRule') await endRuleFrom(tx.recurringId!, tx.competenceMonth);
    else await deleteTransaction(tx, scope);
    closeScreen();
  }

  const parts = mode === 'installments' && cents > 0 ? splitInstallments(cents, installments) : null;
  const title = tx ? s.form.editTitle : income ? s.home.newIncome : s.home.newExpense;

  if (!loaded) return <Stack.Screen options={{ title }} />;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView ref={scrollRef} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {!tx && (
          <SegmentedButtons
            value={type}
            onValueChange={(v) => changeType(v as EntryType)}
            buttons={[
              {
                value: 'expense',
                label: s.common.expense,
                icon: 'arrow-down',
                checkedColor: theme.finance.expense,
                style: type === 'expense' ? { backgroundColor: theme.finance.expenseContainer } : undefined,
              },
              {
                value: 'income',
                label: s.common.income,
                icon: 'arrow-up',
                checkedColor: theme.finance.income,
                style: type === 'income' ? { backgroundColor: theme.finance.incomeContainer } : undefined,
              },
            ]}
          />
        )}

        {isRecurring && tx && (
          <View style={[styles.info, { backgroundColor: theme.colors.secondaryContainer }]}>
            <MaterialCommunityIcons name="repeat" size={20} color={theme.colors.onSecondaryContainer} />
            <View style={styles.flex}>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSecondaryContainer }}>
                {s.form.recurringInfo(income ? s.form.monthlyIncome : s.form.fixedExpense, f.month(tx.competenceMonth))}
              </Text>
              <Button
                compact
                mode="text"
                style={styles.infoBtn}
                onPress={() => router.push({ pathname: '/recurring-form', params: { id: tx.recurringId! } })}>
                {s.form.changeAllMonths}
              </Button>
            </View>
          </View>
        )}
        {isInstallment && tx && (
          <View style={[styles.info, { backgroundColor: theme.colors.secondaryContainer }]}>
            <MaterialCommunityIcons name="credit-card-clock-outline" size={20} color={theme.colors.onSecondaryContainer} />
            <Text variant="bodyMedium" style={[styles.flex, { color: theme.colors.onSecondaryContainer }]}>
              {s.form.installmentInfo(tx.installmentNumber!, tx.installmentTotal!)}
            </Text>
          </View>
        )}

        <TourTarget id="form-amount">
          <BigAmountInput
            key={`${savedCount}-${lang}`}
            label={mode === 'installments' ? s.form.totalAmount : income ? s.form.howMuchIn : s.form.howMuchCost}
            cents={shownCents}
            onChange={(c) => {
              setCents(c);
              clearError('amount');
            }}
            editable={!hourly}
            color={accent}
            error={errors.amount}
            // Durante o tour o teclado cobriria o balão.
            autoFocus={!tx && !hourly && !tour?.active}
          />
        </TourTarget>

        {hourly && (
          <View style={[styles.box, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface }]}>
            <View style={styles.hourRow}>
              <View style={styles.flex}>
                <TextInput
                  mode="outlined"
                  label={s.form.hoursWorked}
                  value={hoursText}
                  placeholder={s.form.hoursPlaceholder}
                  onChangeText={(t) => {
                    setHoursText(t.slice(0, 8));
                    clearError('hours');
                  }}
                  keyboardType="numbers-and-punctuation"
                  left={<TextInput.Icon icon="clock-outline" />}
                  error={!!errors.hours}
                  autoFocus={!tx}
                />
              </View>
              <View style={styles.flex}>
                <MoneyInput
                  label={s.form.hourlyRate}
                  cents={rate}
                  onChange={(c) => {
                    setRateCents(c);
                    clearError('rate');
                  }}
                  error={!!errors.rate}
                />
              </View>
            </View>
            <HelperText type={errors.hours || errors.rate ? 'error' : 'info'} style={styles.noPad}>
              {errors.hours || errors.rate || s.form.hoursHelp}
            </HelperText>
            {minutes && rate > 0 ? (
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {s.form.hourlyTotal(f.hours(minutes), f.money(rate), f.money(hourlyTotal))}
              </Text>
            ) : null}
            {prefs?.closingDay && date ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {s.form.countsFor(f.month(closingMonthOf(date, prefs.closingDay)), prefs.closingDay)}
              </Text>
            ) : null}
            {prefs?.hourlyRateCents && rateCents === null ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {s.form.hourlyFromSettings}
              </Text>
            ) : null}
          </View>
        )}

        <DescriptionInput
          type={type}
          value={description}
          onChange={(t) => {
            setDescription(t);
            clearError('description');
          }}
          onPick={(sg) => {
            setDescription(sg.description);
            const cat = sg.categoryId ? byId.get(sg.categoryId) : undefined;
            if (cat && !cat.archived) setCategoryId(cat.id);
            if (cents === 0 && !hourly) setCents(sg.amountCents);
            setErrors({});
          }}
          categories={byId}
          error={errors.description}
          placeholder={income ? s.form.incomePlaceholder : s.form.expensePlaceholder}
        />

        <CategoryPicker
          categories={categories}
          value={categoryId}
          onChange={(id) => {
            setCategoryId(id);
            clearError('category');
          }}
          error={errors.category}
          onCreateNew={() => setNewCategory(true)}
        />

        {!tx && (
          <TourTarget id="form-repeat" style={styles.gap}>
            <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
              {income ? s.form.repetition : s.form.paymentMode}
            </Text>
            <SegmentedButtons
              value={mode}
              onValueChange={(v) => setMode(v as Mode)}
              buttons={
                income
                  ? [
                      { value: 'single', label: s.form.once, icon: 'numeric-1-circle-outline' },
                      { value: 'recurring', label: s.form.everyMonth, icon: 'repeat' },
                      { value: 'hourly', label: s.form.hourly, icon: 'clock-outline' },
                    ]
                  : [
                      { value: 'single', label: s.form.cash, icon: 'numeric-1-circle-outline' },
                      { value: 'installments', label: s.form.installments, icon: 'credit-card-clock-outline' },
                      { value: 'recurring', label: s.form.fixed, icon: 'repeat' },
                    ]
              }
            />
            {mode === 'recurring' && repeatMonths === null && (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {s.form.recurringHint(income, date ? String(dayOf(date)) : '—')}
              </Text>
            )}
          </TourTarget>
        )}

        {mode === 'recurring' && !tx && (
          <View style={[styles.box, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface }]}>
            <Text variant="bodyLarge">{s.form.repeatFor}</Text>
            <View style={styles.chips}>
              <Chip
                compact
                selected={repeatMonths === null}
                showSelectedCheck={false}
                selectedColor={repeatMonths === null ? accent : undefined}
                style={chipStyle(repeatMonths === null)}
                icon="all-inclusive"
                onPress={() => {
                  setRepeatMonths(null);
                  clearError('repeat');
                }}>
                {s.form.noEnd}
              </Chip>
              {REPEAT_SHORTCUTS.map((n) => (
                <Chip
                  key={n}
                  compact
                  selected={repeatMonths === n}
                  showSelectedCheck={false}
                  selectedColor={repeatMonths === n ? accent : undefined}
                  style={chipStyle(repeatMonths === n)}
                  onPress={() => {
                    setRepeatMonths(n);
                    clearError('repeat');
                  }}>
                  {s.form.monthsCount(n)}
                </Chip>
              ))}
            </View>
            {repeatMonths !== null && (
              <View style={styles.stepper}>
                <Text variant="bodyLarge" style={styles.flex}>
                  {s.form.repeatMonths}
                </Text>
                <IconButton
                  icon="minus"
                  mode="contained-tonal"
                  size={18}
                  onPress={() => setRepeatMonths((n) => Math.max(2, (n ?? 2) - 1))}
                  accessibilityLabel={s.form.fewerMonths}
                />
                <Text variant="titleLarge" style={styles.count}>
                  {repeatMonths}
                </Text>
                <IconButton
                  icon="plus"
                  mode="contained-tonal"
                  size={18}
                  onPress={() => setRepeatMonths((n) => Math.min(MAX_REPEAT_MONTHS, (n ?? 2) + 1))}
                  accessibilityLabel={s.form.moreMonths}
                />
              </View>
            )}
            {errors.repeat ? (
              <HelperText type="error" style={styles.noPad}>
                {errors.repeat}
              </HelperText>
            ) : repeatMonths !== null && date ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {s.form.repeatSummary(
                  income,
                  repeatMonths,
                  String(dayOf(date)),
                  f.month(monthOf(date)),
                  f.month(addMonths(monthOf(date), repeatMonths - 1)),
                )}
              </Text>
            ) : null}
          </View>
        )}

        {mode === 'installments' && !tx && (
          <View style={[styles.box, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface }]}>
            <View style={styles.stepper}>
              <Text variant="bodyLarge" style={styles.flex}>
                {s.form.installmentCount}
              </Text>
              <IconButton
                icon="minus"
                mode="contained-tonal"
                size={18}
                onPress={() => setInstallments((n) => Math.max(2, n - 1))}
                accessibilityLabel={s.form.fewerInstallments}
              />
              <Text variant="titleLarge" style={styles.count}>
                {installments}
              </Text>
              <IconButton
                icon="plus"
                mode="contained-tonal"
                size={18}
                onPress={() => setInstallments((n) => Math.min(48, n + 1))}
                accessibilityLabel={s.form.moreInstallments}
              />
            </View>
            <View style={styles.chips}>
              {INSTALLMENT_SHORTCUTS.map((n) => (
                <Chip
                  key={n}
                  compact
                  selected={installments === n}
                  showSelectedCheck={false}
                  selectedColor={installments === n ? accent : undefined}
                  style={chipStyle(installments === n)}
                  onPress={() => setInstallments(n)}>
                  {n}x
                </Chip>
              ))}
            </View>
            {parts && (
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {s.form.installmentsSummary(
                  installments,
                  f.money(parts[1]!),
                  parts[0] !== parts[1] ? f.money(parts[0]!) : null,
                )}
              </Text>
            )}
          </View>
        )}

        <DateInput
          label={mode === 'installments' ? s.form.purchaseDate : mode === 'recurring' ? s.form.firstEntry : s.common.date}
          value={date}
          onChange={(d) => {
            setDate(d);
            clearError('date');
          }}
        />

        <View style={[styles.box, styles.switchRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <MaterialCommunityIcons name={paid ? 'check-circle' : 'clock-outline'} size={22} color={paid ? accent : theme.finance.warning} />
          <View style={styles.flex}>
            <Text variant="bodyLarge">{income ? s.form.alreadyReceived : s.form.alreadyPaid}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {paid ? s.form.countsRealized : income ? s.form.staysToReceive : s.form.staysToPay}
              {mode === 'installments' && !tx ? s.form.firstInstallmentOnly : ''}
            </Text>
          </View>
          <Switch value={paid} onValueChange={setPaid} color={accent} />
        </View>

        {showNotes ? (
          <TextInput
            mode="outlined"
            label={s.form.notes}
            value={notes}
            onChangeText={setNotes}
            maxLength={500}
            multiline
            autoFocus={!notes}
            left={<TextInput.Icon icon="note-text-outline" />}
          />
        ) : (
          <Button mode="text" icon="note-plus-outline" onPress={() => setShowNotes(true)} style={styles.left}>
            {s.form.addNotes}
          </Button>
        )}

        <Button
          mode="contained"
          onPress={() => save()}
          loading={saving}
          disabled={saving}
          buttonColor={accent}
          textColor={onAccent}
          style={styles.save}
          contentStyle={styles.saveContent}>
          {tx ? s.form.saveChanges : s.form.add}
        </Button>
        {!tx && (
          <Button mode="outlined" icon="plus" onPress={() => save(undefined, true)} disabled={saving} textColor={accent}>
            {s.form.addAnother}
          </Button>
        )}
        {tx && (
          <Button
            mode="text"
            icon="delete-outline"
            textColor={theme.colors.error}
            onPress={() => (isInstallment || isRecurring ? setAskScope('delete') : setConfirmDelete(true))}>
            {s.common.delete}
          </Button>
        )}
      </ScrollView>

      <QuickCategoryDialog
        visible={newCategory}
        type={type}
        usedColors={allCategories.filter((c) => c.type === type).map((c) => c.color)}
        onDismiss={() => setNewCategory(false)}
        onCreated={(c) => {
          setNewCategory(false);
          setCategoryId(c.id);
          clearError('category');
        }}
      />

      <Snackbar
        visible={!!snack}
        onDismiss={() => setSnack(null)}
        duration={2500}
        action={{ label: s.common.close, onPress: closeScreen }}>
        {snack}
      </Snackbar>

      <Portal>
        <Dialog visible={askScope === 'save'} onDismiss={() => setAskScope(null)} style={styles.dialog}>
          <Dialog.Title>{s.form.applyToWhich}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{s.form.applyToWhichText}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.column}>
            <Button onPress={() => save('one')}>{s.form.onlyThisInstallment}</Button>
            <Button onPress={() => save('following')}>{s.form.thisAndNext}</Button>
            <Button onPress={() => setAskScope(null)}>{s.common.cancel}</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={askScope === 'delete'} onDismiss={() => setAskScope(null)} style={styles.dialog}>
          <Dialog.Title>{s.common.delete}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {isRecurring
                ? s.form.deleteRecurringText(tx ? f.month(tx.competenceMonth) : '', income)
                : s.form.deleteInstallmentText}
            </Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.column}>
            <Button textColor={theme.colors.error} onPress={() => remove('one')}>
              {isRecurring ? s.form.onlyThisMonth : s.form.onlyThisInstallment}
            </Button>
            <Button textColor={theme.colors.error} onPress={() => remove(isRecurring ? 'endRule' : 'following')}>
              {isRecurring ? s.form.endFromThisMonth : s.form.thisAndNext}
            </Button>
            <Button onPress={() => setAskScope(null)}>{s.common.cancel}</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)} style={styles.dialog}>
          <Dialog.Title>{s.form.deleteTitle}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{s.form.deleteText(tx?.description ?? '')}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)}>{s.common.cancel}</Button>
            <Button textColor={theme.colors.error} onPress={() => remove('one')}>
              {s.common.delete}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 48 },
  flex: { flex: 1 },
  gap: { gap: 8 },
  left: { alignSelf: 'flex-start' },
  info: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 16, alignItems: 'flex-start' },
  infoBtn: { alignSelf: 'flex-start', marginLeft: -8 },
  box: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  hourRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  noPad: { paddingHorizontal: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  count: { minWidth: 36, textAlign: 'center', fontWeight: '700' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  save: { marginTop: 4 },
  saveContent: { paddingVertical: 6 },
  column: { flexDirection: 'column', alignItems: 'flex-end' },
  dialog: { maxWidth: 520, width: '92%', alignSelf: 'center' },
});
