import { getDb } from '@/db/database';
import { listRecords } from '@/db/repository';
import { addMonths } from '@/utils/dates';

import { ruleAppliesTo } from './recurring';
import type { EntryType, RecurringRule } from './types';

/** Relatórios calculados no banco local (funcionam offline). */

export interface MonthTotals {
  month: string;
  income: number;
  expense: number;
}

/** Receitas e despesas de `count` meses terminando em `lastMonth` (inclusive), em ordem cronológica. */
export async function monthlyTotals(lastMonth: string, count: number): Promise<MonthTotals[]> {
  const first = addMonths(lastMonth, -(count - 1));
  const rows = await getDb().getAllAsync<{ m: string; type: EntryType; total: number }>(
    `SELECT competenceMonth AS m, type, SUM(amountCents) AS total FROM transactions
     WHERE deletedAt IS NULL AND competenceMonth BETWEEN ? AND ?
     GROUP BY competenceMonth, type`,
    first,
    lastMonth,
  );
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(first, i);
    const of = (t: EntryType) => rows.find((r) => r.m === month && r.type === t)?.total ?? 0;
    return { month, income: of('income'), expense: of('expense') };
  });
}

export interface CategoryTotal {
  categoryId: string | null;
  total: number;
  count: number;
}

/** Total por categoria no mês, do maior para o menor. */
export async function categoryTotals(month: string, type: EntryType): Promise<CategoryTotal[]> {
  return getDb().getAllAsync<CategoryTotal>(
    `SELECT categoryId, SUM(amountCents) AS total, COUNT(*) AS count FROM transactions
     WHERE deletedAt IS NULL AND competenceMonth = ? AND type = ?
     GROUP BY categoryId ORDER BY total DESC`,
    month,
    type,
  );
}

export interface CommittedMonth {
  month: string;
  /** Gastos fixos previstos (lançamento já gerado ou valor da regra). */
  fixed: number;
  /** Parcelas de compras já feitas. */
  installments: number;
  /** Receitas mensais previstas. */
  income: number;
}

/**
 * O que já está comprometido nos próximos meses: gastos fixos e parcelas.
 * Meses futuros ainda não abertos não têm os fixos gerados, então usa o valor da regra.
 */
export async function committedMonths(fromMonth: string, count: number): Promise<CommittedMonth[]> {
  const last = addMonths(fromMonth, count - 1);
  const [rules, rows] = await Promise.all([
    listRecords<RecurringRule>('recurringRules'),
    getDb().getAllAsync<{ m: string; type: EntryType; recurringId: string | null; installment: number; amountCents: number }>(
      `SELECT competenceMonth AS m, type, recurringId, installmentGroupId IS NOT NULL AS installment, amountCents
       FROM transactions WHERE deletedAt IS NULL AND competenceMonth BETWEEN ? AND ?
         AND (recurringId IS NOT NULL OR installmentGroupId IS NOT NULL)`,
      fromMonth,
      last,
    ),
  ]);
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(fromMonth, i);
    const inMonth = rows.filter((r) => r.m === month);
    let fixed = 0;
    let income = 0;
    for (const rule of rules) {
      if (!ruleAppliesTo(rule, month)) continue;
      const occ = inMonth.find((r) => r.recurringId === rule.id);
      const value = occ ? occ.amountCents : rule.amountCents;
      if (rule.type === 'income') income += value;
      else fixed += value;
    }
    const installments = inMonth.filter((r) => r.installment && r.type === 'expense').reduce((s, r) => s + r.amountCents, 0);
    return { month, fixed, installments, income };
  });
}

export interface Suggestion {
  description: string;
  categoryId: string | null;
  amountCents: number;
  uses: number;
}

/**
 * Descrições usadas antes (para completar ao digitar), com a categoria e o valor
 * mais recentes. As mais frequentes primeiro.
 */
/**
 * Descrições mais usadas (últimos 6 meses, sem os lançamentos gerados por fixos),
 * para oferecer antes de digitar. A mais recente de cada uma define categoria e valor.
 */
export async function frequentDescriptions(type: EntryType, limit = 8): Promise<Suggestion[]> {
  const rows = await getDb().getAllAsync<{ description: string; categoryId: string | null; amountCents: number }>(
    `SELECT description, categoryId, amountCents FROM transactions
     WHERE deletedAt IS NULL AND type = ? AND recurringId IS NULL AND date >= date('now', '-180 days')
     ORDER BY date DESC, updatedAt DESC LIMIT 500`,
    type,
  );
  const groups = new Map<string, Suggestion>();
  for (const r of rows) {
    const key = r.description.trim().toLocaleLowerCase();
    const g = groups.get(key);
    if (g) g.uses++;
    else groups.set(key, { ...r, uses: 1 });
  }
  // Mais usadas primeiro; empate fica com a mais recente (ordem de inserção).
  return [...groups.values()].sort((a, b) => b.uses - a.uses).slice(0, limit);
}

export async function descriptionSuggestions(type: EntryType, text: string, limit = 5): Promise<Suggestion[]> {
  const q = text.trim();
  if (q.length < 1) return [];
  // "!" escapa os curingas do LIKE (% e _) digitados pelo usuário.
  const pattern = `%${q.replace(/[!%_]/g, (c) => '!' + c)}%`;
  const rows = await getDb().getAllAsync<{ description: string; categoryId: string | null; amountCents: number }>(
    `SELECT description, categoryId, amountCents FROM transactions
     WHERE deletedAt IS NULL AND type = ? AND description LIKE ? ESCAPE '!'
     ORDER BY updatedAt DESC LIMIT 300`,
    type,
    pattern,
  );
  // Agrupa por descrição (sem diferenciar maiúsculas): o mais recente define categoria e valor.
  const groups = new Map<string, Suggestion>();
  for (const r of rows) {
    const key = r.description.toLocaleLowerCase('pt-BR');
    const g = groups.get(key);
    if (g) g.uses++;
    else groups.set(key, { ...r, uses: 1 });
  }
  const lower = q.toLocaleLowerCase('pt-BR');
  return [...groups.values()]
    .sort((a, b) => {
      const pa = a.description.toLocaleLowerCase('pt-BR').startsWith(lower) ? 1 : 0;
      const pb = b.description.toLocaleLowerCase('pt-BR').startsWith(lower) ? 1 : 0;
      return pb - pa || b.uses - a.uses;
    })
    .slice(0, limit);
}

/** Categorias mais usadas nos últimos 90 dias (para aparecerem primeiro). */
export async function categoryUsageRank(type: EntryType): Promise<Map<string, number>> {
  const rows = await getDb().getAllAsync<{ categoryId: string; n: number }>(
    `SELECT categoryId, COUNT(*) AS n FROM transactions
     WHERE deletedAt IS NULL AND type = ? AND categoryId IS NOT NULL AND date >= date('now', '-90 days')
     GROUP BY categoryId`,
    type,
  );
  return new Map(rows.map((r) => [r.categoryId, r.n]));
}
