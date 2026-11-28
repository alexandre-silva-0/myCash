import { getDb } from '@/db/database';
import {
  deleteRecord,
  fromSqlRow,
  getRecord,
  inTransaction,
  insertRecord,
  listRecords,
  notifyChanged,
  recordExists,
  restoreRecord,
  updateRecord,
  type NewRecord,
} from '@/db/repository';
import { addMonths, currentMonth, dateInMonth } from '@/utils/dates';

import type { RecurringRule, Transaction } from './types';
import { recurringOccurrenceId } from './uuid';

/**
 * Gastos fixos e receitas recorrentes.
 *
 * A regra (recurringRules) descreve "todo dia X, valor Y, de tal mês em diante".
 * O lançamento de cada mês é gerado quando o mês é aberto no app, com id
 * determinístico (regra + mês): dois aparelhos geram o mesmo registro.
 * O lançamento gerado sai com data de alteração antiga, para que qualquer edição
 * real (valor diferente, marcado como pago) vença na sincronização.
 */
const GENERATED_AT = '2000-01-01T00:00:00.000Z';

export function ruleAppliesTo(rule: Pick<RecurringRule, 'active' | 'startMonth' | 'endMonth'>, month: string): boolean {
  return rule.active && rule.startMonth <= month && (rule.endMonth === null || rule.endMonth >= month);
}

function occurrenceFields(rule: RecurringRule, month: string): NewRecord<Transaction> {
  return {
    type: rule.type,
    kind: rule.type === 'income' ? 'income' : 'fixed',
    description: rule.description,
    amountCents: rule.amountCents,
    categoryId: rule.categoryId,
    date: dateInMonth(month, rule.dayOfMonth),
    competenceMonth: month,
    paid: false,
    notes: null,
    recurringId: rule.id,
    installmentGroupId: null,
    installmentNumber: null,
    installmentTotal: null,
    workedMinutes: null,
    hourlyRateCents: null,
  };
}

const inFlight = new Map<string, Promise<void>>();

/** Gera os lançamentos das regras ativas que ainda não existem no mês. */
export function ensureRecurringForMonth(month: string): Promise<void> {
  const running = inFlight.get(month);
  if (running) return running;
  const p = generate(month).finally(() => inFlight.delete(month));
  inFlight.set(month, p);
  return p;
}

async function generate(month: string): Promise<void> {
  const rules = await listRecords<RecurringRule>(
    'recurringRules',
    'active = 1 AND startMonth <= ? AND (endMonth IS NULL OR endMonth >= ?)',
    [month, month],
  );
  let created = 0;
  for (const rule of rules) {
    const id = await recurringOccurrenceId(rule.id, month);
    // Já gerado (mesmo que excluído pelo usuário "só neste mês"): não recria.
    if (await recordExists('transactions', id)) continue;
    const other = await getDb().getFirstAsync<{ id: string }>(
      'SELECT id FROM transactions WHERE recurringId = ? AND competenceMonth = ?',
      rule.id,
      month,
    );
    if (other) continue;
    await insertRecord<Transaction>('transactions', { ...occurrenceFields(rule, month), id }, {
      updatedAt: GENERATED_AT,
      silent: true,
    });
    created++;
  }
  if (created > 0) notifyChanged(['transactions']);
}

export interface RuleInput {
  type: RecurringRule['type'];
  description: string;
  amountCents: number;
  categoryId: string | null;
  dayOfMonth: number;
  startMonth: string;
  endMonth: string | null;
}

/** Cria a regra e o lançamento do primeiro mês com os valores informados (ex.: já pago). */
export async function createRule(
  input: RuleInput,
  first: { date: string; paid: boolean; notes: string | null },
): Promise<RecurringRule> {
  let rule!: RecurringRule;
  await inTransaction(async () => {
    rule = await insertRecord<RecurringRule>('recurringRules', { ...input, active: true }, { silent: true });
    const id = await recurringOccurrenceId(rule.id, input.startMonth);
    await insertRecord<Transaction>(
      'transactions',
      { ...occurrenceFields(rule, input.startMonth), id, date: first.date, paid: first.paid, notes: first.notes },
      { silent: true },
    );
  });
  notifyChanged(['recurringRules', 'transactions']);
  return rule;
}

async function occurrencesFrom(ruleId: string, fromMonth: string, includeDeleted = false): Promise<Transaction[]> {
  const rows = await getDb().getAllAsync<Record<string, unknown>>(
    `SELECT * FROM transactions WHERE recurringId = ? AND competenceMonth >= ? ${includeDeleted ? '' : 'AND deletedAt IS NULL'}`,
    ruleId,
    fromMonth,
  );
  return rows.map((r) => fromSqlRow<Transaction>('transactions', r));
}

/**
 * Altera a regra. Os lançamentos ainda não pagos do mês atual em diante passam a
 * seguir a regra; meses pagos e meses anteriores ficam como estão.
 */
export async function updateRule(ruleId: string, changes: Partial<RuleInput & { active: boolean }>): Promise<void> {
  const old = await getRecord<RecurringRule>('recurringRules', ruleId);
  if (!old) return;
  const rule: RecurringRule = { ...old, ...changes };
  const from = currentMonth();

  await inTransaction(async () => {
    await updateRecord<RecurringRule>('recurringRules', ruleId, changes, { silent: true });

    for (const occ of await occurrencesFrom(ruleId, from, true)) {
      const month = occ.competenceMonth;
      const applies = ruleAppliesTo(rule, month);
      const fields = occurrenceFields(rule, month);
      const sync = {
        description: fields.description,
        amountCents: fields.amountCents,
        categoryId: fields.categoryId,
        date: fields.date,
        type: fields.type,
        kind: fields.kind,
      };
      if (occ.deletedAt) {
        // Mês que voltou a valer (regra reativada ou período ampliado): restaura o lançamento.
        if (applies && !ruleAppliesTo(old, month)) {
          await restoreRecord<Transaction>('transactions', occ.id, { ...sync, paid: false }, { silent: true });
        }
      } else if (occ.paid) {
        continue;
      } else if (!applies) {
        await deleteRecord('transactions', occ.id, { silent: true });
      } else {
        await updateRecord<Transaction>('transactions', occ.id, sync, { silent: true });
      }
    }
  });
  notifyChanged(['recurringRules', 'transactions']);
}

/** Encerra a regra a partir de `month` (inclusive): este mês e os próximos deixam de ter o lançamento. */
export async function endRuleFrom(ruleId: string, month: string): Promise<void> {
  const rule = await getRecord<RecurringRule>('recurringRules', ruleId);
  if (!rule) return;
  const last = addMonths(month, -1);
  if (last < rule.startMonth) {
    await deleteRule(ruleId, { fromMonth: month, includePaid: true });
    return;
  }
  await updateRule(ruleId, { endMonth: last });
  // Lançamentos já pagos a partir de `month` também saem (o usuário pediu para encerrar aqui).
  await inTransaction(async () => {
    for (const occ of await occurrencesFrom(ruleId, month)) await deleteRecord('transactions', occ.id, { silent: true });
  });
  notifyChanged(['transactions']);
}

/**
 * Exclui a regra e os lançamentos a partir de `fromMonth` (padrão: mês atual).
 * Por padrão os já pagos ficam, como histórico.
 */
export async function deleteRule(
  ruleId: string,
  { fromMonth = currentMonth(), includePaid = false }: { fromMonth?: string; includePaid?: boolean } = {},
): Promise<void> {
  await inTransaction(async () => {
    await deleteRecord('recurringRules', ruleId, { silent: true });
    for (const occ of await occurrencesFrom(ruleId, fromMonth)) {
      if (includePaid || !occ.paid) await deleteRecord('transactions', occ.id, { silent: true });
    }
  });
  notifyChanged(['recurringRules', 'transactions']);
}
