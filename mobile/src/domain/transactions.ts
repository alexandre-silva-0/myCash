import { randomUUID } from 'expo-crypto';

import { getDb } from '@/db/database';
import {
  deleteRecord,
  fromSqlRow,
  inTransaction,
  insertRecord,
  listRecords,
  notifyChanged,
  updateRecord,
  type NewRecord,
} from '@/db/repository';
import { addMonths, closingMonthOf, currentMonth, dateInMonth, dayOf, monthOf } from '@/utils/dates';

import { getPreferences } from './preferences';
import type { EntryType, Transaction } from './types';

export interface EntryInput {
  type: EntryType;
  description: string;
  amountCents: number;
  categoryId: string | null;
  date: string;
  paid: boolean;
  notes: string | null;
  /** Receita por hora: minutos trabalhados e valor da hora (o valor total já vem calculado). */
  workedMinutes?: number | null;
  hourlyRateCents?: number | null;
}

/** Valor de uma receita por hora, arredondado ao centavo. */
export function hourlyAmount(minutes: number, rateCents: number): number {
  return Math.round((minutes * rateCents) / 60);
}

/** "só esta" ou "esta e as próximas" (parcelas). */
export type EditScope = 'one' | 'following';

export function monthTransactions(month: string): Promise<Transaction[]> {
  return listRecords<Transaction>('transactions', 'competenceMonth = ?', [month], 'date DESC, createdAt DESC');
}

export function recentTransactions(limit: number): Promise<Transaction[]> {
  return listRecords<Transaction>('transactions', `date <= date('now', 'localtime')`, [], `date DESC, createdAt DESC LIMIT ${limit}`);
}

/**
 * Mês em que o lançamento conta. Receita por hora segue o dia de fechamento dos Ajustes
 * (depois dele, vai para o mês seguinte); o resto, o mês da data.
 */
async function entryMonth(input: Pick<EntryInput, 'type' | 'date' | 'workedMinutes'>): Promise<string> {
  if (input.type !== 'income' || !input.workedMinutes) return monthOf(input.date);
  return closingMonthOf(input.date, (await getPreferences())?.closingDay ?? null);
}

/**
 * Reorganiza as receitas por hora já lançadas depois de mudar o dia de fechamento.
 * Devolve quantas mudaram de mês.
 */
export async function applyClosingDay(closingDay: number | null): Promise<number> {
  const list = await listRecords<Transaction>('transactions', 'workedMinutes IS NOT NULL AND recurringId IS NULL', []);
  let changed = 0;
  await inTransaction(async () => {
    for (const t of list) {
      const month = closingMonthOf(t.date, closingDay);
      if (month === t.competenceMonth) continue;
      await updateRecord<Transaction>('transactions', t.id, { competenceMonth: month }, { silent: true });
      changed++;
    }
  });
  if (changed) notifyChanged(['transactions']);
  return changed;
}

/** Receita avulsa ou gasto variável à vista. */
export async function createSingle(input: EntryInput): Promise<void> {
  await insertRecord<Transaction>('transactions', {
    ...input,
    kind: input.type === 'income' ? 'income' : 'variable',
    competenceMonth: await entryMonth(input),
    recurringId: null,
    installmentGroupId: null,
    installmentNumber: null,
    installmentTotal: null,
    workedMinutes: input.type === 'income' ? (input.workedMinutes ?? null) : null,
    hourlyRateCents: input.type === 'income' ? (input.hourlyRateCents ?? null) : null,
  });
}

/** Divide o total em N parcelas; os centavos que sobram vão na primeira. */
export function splitInstallments(totalCents: number, count: number): number[] {
  const base = Math.floor(totalCents / count);
  const rest = totalCents - base * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + rest : base));
}

/**
 * Compra parcelada: N lançamentos, um por mês a partir do mês da data, no mesmo dia
 * (ajustado ao tamanho do mês). As parcelas de meses já passados saem como pagas.
 */
export async function createInstallments(input: EntryInput, count: number): Promise<void> {
  const groupId = randomUUID();
  const amounts = splitInstallments(input.amountCents, count);
  const firstMonth = monthOf(input.date);
  const day = dayOf(input.date);
  const now = currentMonth();
  await inTransaction(async () => {
    for (let i = 0; i < count; i++) {
      const month = addMonths(firstMonth, i);
      const record: NewRecord<Transaction> = {
        ...input,
        kind: 'variable',
        amountCents: amounts[i]!,
        date: i === 0 ? input.date : dateInMonth(month, day),
        competenceMonth: month,
        paid: i === 0 ? input.paid : month < now,
        notes: input.notes,
        recurringId: null,
        installmentGroupId: groupId,
        installmentNumber: i + 1,
        installmentTotal: count,
        workedMinutes: null,
        hourlyRateCents: null,
      };
      await insertRecord<Transaction>('transactions', record, { silent: true });
    }
  });
  notifyChanged(['transactions']);
}

async function followingInstallments(tx: Transaction): Promise<Transaction[]> {
  const rows = await getDb().getAllAsync<Record<string, unknown>>(
    'SELECT * FROM transactions WHERE installmentGroupId = ? AND installmentNumber >= ? AND deletedAt IS NULL',
    tx.installmentGroupId,
    tx.installmentNumber,
  );
  return rows.map((r) => fromSqlRow<Transaction>('transactions', r));
}

/**
 * Edita um lançamento. Em parcelas, com scope "following", descrição, categoria,
 * valor e observação valem também para as próximas parcelas (a data muda só nesta).
 */
export async function updateTransaction(tx: Transaction, input: EntryInput, scope: EditScope = 'one'): Promise<void> {
  const own = {
    description: input.description,
    amountCents: input.amountCents,
    categoryId: input.categoryId,
    date: input.date,
    competenceMonth: tx.recurringId ? tx.competenceMonth : await entryMonth({ ...input, type: tx.type }),
    paid: input.paid,
    notes: input.notes,
    workedMinutes: input.workedMinutes ?? null,
    hourlyRateCents: input.hourlyRateCents ?? null,
  };
  if (scope === 'one' || !tx.installmentGroupId) {
    await updateRecord<Transaction>('transactions', tx.id, own);
    return;
  }
  await inTransaction(async () => {
    await updateRecord<Transaction>('transactions', tx.id, own, { silent: true });
    for (const other of await followingInstallments(tx)) {
      if (other.id === tx.id) continue;
      await updateRecord<Transaction>(
        'transactions',
        other.id,
        { description: input.description, amountCents: input.amountCents, categoryId: input.categoryId, notes: input.notes },
        { silent: true },
      );
    }
  });
  notifyChanged(['transactions']);
}

export async function deleteTransaction(tx: Transaction, scope: EditScope = 'one'): Promise<void> {
  if (scope === 'one' || !tx.installmentGroupId) {
    await deleteRecord('transactions', tx.id);
    return;
  }
  await inTransaction(async () => {
    for (const other of await followingInstallments(tx)) await deleteRecord('transactions', other.id, { silent: true });
  });
  notifyChanged(['transactions']);
}

export async function setPaid(tx: Transaction, paid: boolean): Promise<void> {
  await updateRecord<Transaction>('transactions', tx.id, { paid });
}

export interface MonthSummary {
  income: number;
  expense: number;
  incomeDone: number;
  expenseDone: number;
  fixed: number;
  variable: number;
}

export function summarize(list: Transaction[]): MonthSummary {
  const s: MonthSummary = { income: 0, expense: 0, incomeDone: 0, expenseDone: 0, fixed: 0, variable: 0 };
  for (const t of list) {
    if (t.type === 'income') {
      s.income += t.amountCents;
      if (t.paid) s.incomeDone += t.amountCents;
    } else {
      s.expense += t.amountCents;
      if (t.paid) s.expenseDone += t.amountCents;
      if (t.kind === 'fixed') s.fixed += t.amountCents;
      else s.variable += t.amountCents;
    }
  }
  return s;
}
