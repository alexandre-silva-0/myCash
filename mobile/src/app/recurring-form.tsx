import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, IconButton, Portal, SegmentedButtons, Switch, Text, TextInput } from 'react-native-paper';

import { CategoryPicker } from '@/components/category-picker';
import { MoneyInput } from '@/components/money-input';
import { listCategories } from '@/domain/categories';
import { createRule, deleteRule, updateRule } from '@/domain/recurring';
import type { EntryType, RecurringRule } from '@/domain/types';
import { getRecord } from '@/db/repository';
import { useLiveQuery } from '@/db/use-live-query';
import { useAppTheme } from '@/theme/use-app-theme';
import { closeScreen } from '@/utils/navigation';
import { addMonths, currentMonth, dateInMonth } from '@/utils/dates';
import { formatMonth } from '@/utils/format';

/** Escolha de mês com setas. */
function MonthField({ label, value, onChange }: { label: string; value: string; onChange: (m: string) => void }) {
  const theme = useAppTheme();
  return (
    <View style={[styles.monthField, { borderColor: theme.colors.outline }]}>
      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      <View style={styles.monthRow}>
        <IconButton icon="chevron-left" size={20} onPress={() => onChange(addMonths(value, -1))} accessibilityLabel="Mês anterior" />
        <Text variant="bodyLarge" style={styles.monthText}>
          {formatMonth(value)}
        </Text>
        <IconButton icon="chevron-right" size={20} onPress={() => onChange(addMonths(value, 1))} accessibilityLabel="Próximo mês" />
      </View>
    </View>
  );
}

export default function RecurringFormScreen() {
  const theme = useAppTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const [rule, setRule] = useState<RecurringRule | null>(null);
  const [loaded, setLoaded] = useState(!params.id);
  const [type, setType] = useState<EntryType>('expense');
  const [description, setDescription] = useState('');
  const [cents, setCents] = useState(0);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [day, setDay] = useState(String(new Date().getDate()));
  const [startMonth, setStartMonth] = useState(currentMonth());
  const [hasEnd, setHasEnd] = useState(false);
  const [endMonth, setEndMonth] = useState(addMonths(currentMonth(), 11));
  const [active, setActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    getRecord<RecurringRule>('recurringRules', params.id).then((r) => {
      if (r) {
        setRule(r);
        setType(r.type);
        setDescription(r.description);
        setCents(r.amountCents);
        setCategoryId(r.categoryId);
        setDay(String(r.dayOfMonth));
        setStartMonth(r.startMonth);
        setHasEnd(r.endMonth !== null);
        if (r.endMonth) setEndMonth(r.endMonth);
        setActive(r.active);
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

  async function save() {
    const e: Record<string, string> = {};
    const dayNum = Number(day);
    if (!description.trim()) e.description = 'Informe a descrição';
    if (cents <= 0) e.amount = 'Informe o valor';
    if (!categoryId) e.category = 'Escolha uma categoria';
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) e.day = 'Dia de 1 a 31';
    if (hasEnd && endMonth < startMonth) e.end = 'O fim precisa ser depois do início';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    const input = {
      type,
      description: description.trim(),
      amountCents: cents,
      categoryId,
      dayOfMonth: dayNum,
      startMonth,
      endMonth: hasEnd ? endMonth : null,
    };
    try {
      if (rule) await updateRule(rule.id, { ...input, active });
      else await createRule(input, { date: dateInMonth(startMonth, dayNum), paid: false, notes: null });
      closeScreen();
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!rule) return;
    setConfirmDelete(false);
    await deleteRule(rule.id);
    closeScreen();
  }

  const title = rule ? (income ? 'Editar receita mensal' : 'Editar gasto fixo') : 'Novo fixo';
  if (!loaded) return <Stack.Screen options={{ title }} />;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {!rule && (
          <SegmentedButtons
            value={type}
            onValueChange={(v) => {
              setType(v as EntryType);
              setCategoryId(null);
            }}
            buttons={[
              { value: 'expense', label: 'Gasto fixo', icon: 'arrow-down', checkedColor: theme.finance.expense },
              { value: 'income', label: 'Receita mensal', icon: 'arrow-up', checkedColor: theme.finance.income },
            ]}
          />
        )}
        {rule && (
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            As alterações valem para os lançamentos ainda não {income ? 'recebidos' : 'pagos'} de{' '}
            {formatMonth(currentMonth())} em diante. Meses anteriores e já {income ? 'recebidos' : 'pagos'} não mudam.
          </Text>
        )}

        <View>
          <MoneyInput cents={cents} onChange={setCents} error={!!errors.amount} />
          {errors.amount ? <HelperText type="error">{errors.amount}</HelperText> : null}
        </View>
        <View>
          <TextInput
            mode="outlined"
            label="Descrição"
            value={description}
            maxLength={120}
            placeholder={income ? 'Ex.: Salário' : 'Ex.: Aluguel'}
            onChangeText={setDescription}
            left={<TextInput.Icon icon="text" />}
            error={!!errors.description}
          />
          {errors.description ? <HelperText type="error">{errors.description}</HelperText> : null}
        </View>

        <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} error={errors.category} />

        <View>
          <TextInput
            mode="outlined"
            label={income ? 'Dia do recebimento' : 'Dia do vencimento'}
            value={day}
            onChangeText={(t) => setDay(t.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
            left={<TextInput.Icon icon="calendar-today" />}
            error={!!errors.day}
          />
          <HelperText type={errors.day ? 'error' : 'info'}>
            {errors.day || 'Em meses mais curtos, dias 29 a 31 caem no último dia do mês.'}
          </HelperText>
        </View>

        <MonthField label="Começa em" value={startMonth} onChange={setStartMonth} />

        <View style={[styles.switchRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <View style={styles.flex}>
            <Text variant="bodyLarge">Tem data para acabar</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Ex.: financiamento, contrato
            </Text>
          </View>
          <Switch value={hasEnd} onValueChange={setHasEnd} color={accent} />
        </View>
        {hasEnd && <MonthField label="Último mês" value={endMonth} onChange={setEndMonth} />}
        {errors.end ? <HelperText type="error">{errors.end}</HelperText> : null}

        {rule && (
          <View style={[styles.switchRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
            <View style={styles.flex}>
              <Text variant="bodyLarge">Ativo</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Pausado, não gera lançamentos novos
              </Text>
            </View>
            <Switch value={active} onValueChange={setActive} color={accent} />
          </View>
        )}

        <Button
          mode="contained"
          onPress={save}
          loading={saving}
          disabled={saving}
          buttonColor={accent}
          textColor={theme.dark ? theme.colors.background : "#FFFFFF"}
          style={styles.save}
          contentStyle={styles.saveContent}>
          Salvar
        </Button>
        {rule && (
          <Button mode="text" icon="delete-outline" textColor={theme.colors.error} onPress={() => setConfirmDelete(true)}>
            Excluir
          </Button>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>Excluir “{rule?.description}”?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Os lançamentos ainda não {income ? 'recebidos' : 'pagos'} deste mês em diante serão excluídos. Os já{' '}
              {income ? 'recebidos' : 'pagos'} continuam no histórico.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button textColor={theme.colors.error} onPress={remove}>
              Excluir
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 40 },
  flex: { flex: 1 },
  monthField: { borderWidth: 1, borderRadius: 12, paddingTop: 8, paddingHorizontal: 12 },
  monthRow: { flexDirection: 'row', alignItems: 'center' },
  monthText: { flex: 1, textAlign: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12 },
  save: { marginTop: 4 },
  saveContent: { paddingVertical: 6 },
});
