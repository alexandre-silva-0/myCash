import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, IconButton, Portal, SegmentedButtons, Switch, Text, TextInput } from 'react-native-paper';

import { CategoryPicker } from '@/components/category-picker';
import { DateInput } from '@/components/date-input';
import { MoneyInput } from '@/components/money-input';
import { listCategories } from '@/domain/categories';
import { createRule, endRuleFrom } from '@/domain/recurring';
import {
  createInstallments,
  createSingle,
  deleteTransaction,
  splitInstallments,
  updateTransaction,
  type EditScope,
  type EntryInput,
} from '@/domain/transactions';
import type { EntryType, Transaction } from '@/domain/types';
import { getRecord } from '@/db/repository';
import { useLiveQuery } from '@/db/use-live-query';
import { useAppTheme } from '@/theme/use-app-theme';
import { closeScreen } from '@/utils/navigation';
import { dayOf, monthOf, todayIso } from '@/utils/dates';
import { formatMoney, formatMonth } from '@/utils/format';

type Mode = 'single' | 'installments' | 'recurring';

export default function TransactionFormScreen() {
  const theme = useAppTheme();
  const params = useLocalSearchParams<{ id?: string; type?: EntryType; date?: string }>();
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
  const [installments, setInstallments] = useState(2);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [askScope, setAskScope] = useState<null | 'save' | 'delete'>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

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
      }
      setLoaded(true);
    });
  }, [params.id]);

  const { data: allCategories = [] } = useLiveQuery(() => listCategories(true), [], ['categories']);
  const categories = useMemo(
    () => allCategories.filter((c) => c.type === type && (!c.archived || c.id === categoryId)),
    [allCategories, type, categoryId],
  );

  const income = type === 'income';
  const accent = income ? theme.finance.income : theme.finance.expense;
  const isInstallment = !!tx?.installmentGroupId;
  const isRecurring = !!tx?.recurringId;

  function changeType(t: EntryType) {
    setType(t);
    setCategoryId(null);
    if (t === 'income' && mode === 'installments') setMode('single');
  }

  function validate(): EntryInput | null {
    const e: Record<string, string> = {};
    if (!description.trim()) e.description = 'Informe a descrição';
    if (cents <= 0) e.amount = 'Informe o valor';
    if (!categoryId) e.category = 'Escolha uma categoria';
    if (!date) e.date = 'Informe uma data válida';
    if (mode === 'installments' && (installments < 2 || installments > 48)) e.installments = 'De 2 a 48 parcelas';
    setErrors(e);
    if (Object.keys(e).length > 0) return null;
    return {
      type,
      description: description.trim(),
      amountCents: cents,
      categoryId,
      date: date!,
      paid,
      notes: notes.trim() || null,
    };
  }

  async function save(scope?: EditScope) {
    const input = validate();
    if (!input) return;
    if (tx && isInstallment && !scope) {
      setAskScope('save');
      return;
    }
    setAskScope(null);
    setSaving(true);
    try {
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
            endMonth: null,
          },
          { date: input.date, paid: input.paid, notes: input.notes },
        );
      else await createSingle(input);
      closeScreen();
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
  const title = tx ? 'Editar lançamento' : income ? 'Nova receita' : 'Nova despesa';

  if (!loaded) return <Stack.Screen options={{ title }} />;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {!tx && (
          <SegmentedButtons
            value={type}
            onValueChange={(v) => changeType(v as EntryType)}
            buttons={[
              {
                value: 'expense',
                label: 'Despesa',
                icon: 'arrow-down',
                checkedColor: theme.finance.expense,
                style: type === 'expense' ? { backgroundColor: theme.finance.expenseContainer } : undefined,
              },
              {
                value: 'income',
                label: 'Receita',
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
                {income ? 'Receita mensal' : 'Gasto fixo'}. As alterações aqui valem só para {formatMonth(tx.competenceMonth)}.
              </Text>
              <Button
                compact
                mode="text"
                style={styles.infoBtn}
                onPress={() => router.push({ pathname: '/recurring-form', params: { id: tx.recurringId! } })}>
                Alterar todos os meses
              </Button>
            </View>
          </View>
        )}
        {isInstallment && tx && (
          <View style={[styles.info, { backgroundColor: theme.colors.secondaryContainer }]}>
            <MaterialCommunityIcons name="credit-card-clock-outline" size={20} color={theme.colors.onSecondaryContainer} />
            <Text variant="bodyMedium" style={[styles.flex, { color: theme.colors.onSecondaryContainer }]}>
              Parcela {tx.installmentNumber} de {tx.installmentTotal}.
            </Text>
          </View>
        )}

        <View>
          <MoneyInput
            label={mode === 'installments' ? 'Valor total da compra' : 'Valor'}
            cents={cents}
            onChange={(c) => {
              setCents(c);
              setErrors((e) => ({ ...e, amount: '' }));
            }}
            error={!!errors.amount}
          />
          {errors.amount ? <HelperText type="error">{errors.amount}</HelperText> : null}
        </View>

        <View>
          <TextInput
            mode="outlined"
            label="Descrição"
            value={description}
            maxLength={120}
            placeholder={income ? 'Ex.: Salário' : 'Ex.: Mercado'}
            onChangeText={(t) => {
              setDescription(t);
              setErrors((e) => ({ ...e, description: '' }));
            }}
            left={<TextInput.Icon icon="text" />}
            error={!!errors.description}
          />
          {errors.description ? <HelperText type="error">{errors.description}</HelperText> : null}
        </View>

        <CategoryPicker
          categories={categories}
          value={categoryId}
          onChange={(id) => {
            setCategoryId(id);
            setErrors((e) => ({ ...e, category: '' }));
          }}
          error={errors.category}
        />

        {!tx && (
          <View style={styles.gap}>
            <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
              {income ? 'Repetição' : 'Tipo de gasto'}
            </Text>
            <SegmentedButtons
              value={mode}
              onValueChange={(v) => setMode(v as Mode)}
              buttons={
                income
                  ? [
                      { value: 'single', label: 'Avulsa', icon: 'numeric-1-circle-outline' },
                      { value: 'recurring', label: 'Todo mês', icon: 'repeat' },
                    ]
                  : [
                      { value: 'single', label: 'À vista', icon: 'numeric-1-circle-outline' },
                      { value: 'installments', label: 'Parcelado', icon: 'credit-card-clock-outline' },
                      { value: 'recurring', label: 'Fixo', icon: 'repeat' },
                    ]
              }
            />
            {mode === 'recurring' && (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {income ? 'A receita' : 'O gasto'} será lançad{income ? 'a' : 'o'} automaticamente todo dia{' '}
                {date ? dayOf(date) : '—'}, a partir deste mês. Dá para alterar ou encerrar depois em Ajustes › Fixos do mês.
              </Text>
            )}
          </View>
        )}

        {mode === 'installments' && !tx && (
          <View style={[styles.installments, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface }]}>
            <View style={styles.stepper}>
              <Text variant="bodyLarge" style={styles.flex}>
                Número de parcelas
              </Text>
              <IconButton
                icon="minus"
                mode="contained-tonal"
                size={18}
                onPress={() => setInstallments((n) => Math.max(2, n - 1))}
                accessibilityLabel="Menos parcelas"
              />
              <Text variant="titleLarge" style={styles.count}>
                {installments}
              </Text>
              <IconButton
                icon="plus"
                mode="contained-tonal"
                size={18}
                onPress={() => setInstallments((n) => Math.min(48, n + 1))}
                accessibilityLabel="Mais parcelas"
              />
            </View>
            {parts && (
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {installments}x de {formatMoney(parts[1]!)}
                {parts[0] !== parts[1] ? ` (1ª parcela ${formatMoney(parts[0]!)})` : ''}, uma por mês a partir da data
                da compra.
              </Text>
            )}
          </View>
        )}

        <View>
          <DateInput
            label={mode === 'installments' ? 'Data da compra (1ª parcela)' : mode === 'recurring' ? 'Primeiro lançamento' : 'Data'}
            value={date}
            onChange={(d) => {
              setDate(d);
              setErrors((e) => ({ ...e, date: '' }));
            }}
          />
          {errors.date ? <HelperText type="error">{errors.date}</HelperText> : null}
        </View>

        <View style={[styles.switchRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <MaterialCommunityIcons name={paid ? 'check-circle' : 'clock-outline'} size={22} color={paid ? accent : theme.finance.warning} />
          <View style={styles.flex}>
            <Text variant="bodyLarge">{income ? 'Já recebido' : 'Já pago'}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {paid ? 'Conta no saldo realizado' : income ? 'Fica como "a receber"' : 'Fica como "a pagar"'}
              {mode === 'installments' && !tx ? ' (vale para a 1ª parcela)' : ''}
            </Text>
          </View>
          <Switch value={paid} onValueChange={setPaid} color={accent} />
        </View>

        <TextInput
          mode="outlined"
          label="Observação (opcional)"
          value={notes}
          onChangeText={setNotes}
          maxLength={500}
          multiline
          left={<TextInput.Icon icon="note-text-outline" />}
        />

        <Button
          mode="contained"
          onPress={() => save()}
          loading={saving}
          disabled={saving}
          buttonColor={accent}
          textColor={theme.dark ? theme.colors.background : "#FFFFFF"}
          style={styles.save}
          contentStyle={styles.saveContent}>
          {tx ? 'Salvar alterações' : 'Adicionar'}
        </Button>
        {tx && (
          <Button
            mode="text"
            icon="delete-outline"
            textColor={theme.colors.error}
            onPress={() => (isInstallment || isRecurring ? setAskScope('delete') : setConfirmDelete(true))}>
            Excluir
          </Button>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={askScope === 'save'} onDismiss={() => setAskScope(null)}>
          <Dialog.Title>Aplicar a quais parcelas?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Descrição, valor, categoria e observação podem valer também para as próximas parcelas. A data muda só nesta.
            </Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.column}>
            <Button onPress={() => save('one')}>Só esta parcela</Button>
            <Button onPress={() => save('following')}>Esta e as próximas</Button>
            <Button onPress={() => setAskScope(null)}>Cancelar</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={askScope === 'delete'} onDismiss={() => setAskScope(null)}>
          <Dialog.Title>Excluir</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {isRecurring
                ? `Excluir só o lançamento de ${tx ? formatMonth(tx.competenceMonth) : ''} ou encerrar ${income ? 'a receita mensal' : 'o gasto fixo'} a partir deste mês?`
                : 'Excluir só esta parcela ou também as próximas?'}
            </Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.column}>
            <Button textColor={theme.colors.error} onPress={() => remove('one')}>
              {isRecurring ? 'Só este mês' : 'Só esta parcela'}
            </Button>
            <Button textColor={theme.colors.error} onPress={() => remove(isRecurring ? 'endRule' : 'following')}>
              {isRecurring ? 'Encerrar a partir deste mês' : 'Esta e as próximas'}
            </Button>
            <Button onPress={() => setAskScope(null)}>Cancelar</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>Excluir lançamento?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">“{tx?.description}” será excluído em todos os aparelhos.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button textColor={theme.colors.error} onPress={() => remove('one')}>
              Excluir
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 40 },
  flex: { flex: 1 },
  gap: { gap: 8 },
  info: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 16, alignItems: 'flex-start' },
  infoBtn: { alignSelf: 'flex-start', marginLeft: -8 },
  installments: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  count: { minWidth: 36, textAlign: 'center', fontWeight: '700' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12 },
  save: { marginTop: 4 },
  saveContent: { paddingVertical: 6 },
  column: { flexDirection: 'column', alignItems: 'flex-end' },
});
