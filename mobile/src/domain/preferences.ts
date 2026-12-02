import { getRecord, insertRecord, listRecords, updateRecord, type BaseRecord } from '@/db/repository';
import { currentMonth, dateInMonth } from '@/utils/dates';

import { createRule, endRuleFrom, ruleAppliesTo, updateRule } from './recurring';
import type { Category, Preferences, RecurringRule } from './types';
import { uuidV5 } from './uuid';

/**
 * Preferências da conta (moeda, idioma, valor da hora, salário): um registro por
 * usuário, sincronizado como as outras tabelas. O id é derivado do usuário, então
 * dois aparelhos que criam as preferências gravam o mesmo registro.
 */
export const DEFAULT_CURRENCY = 'BRL';

export type PreferenceChanges = Partial<Omit<Preferences, keyof BaseRecord>>;

export async function getPreferences(): Promise<Preferences | null> {
  const rows = await listRecords<Preferences>('preferences', '1 = 1', [], 'updatedAt DESC LIMIT 1');
  return rows[0] ?? null;
}

export async function savePreferences(userId: string, changes: PreferenceChanges): Promise<void> {
  const current = await getPreferences();
  if (current) {
    await updateRecord<Preferences>('preferences', current.id, changes);
    return;
  }
  await insertRecord<Preferences>('preferences', {
    id: await uuidV5(`preferences:${userId}`),
    currency: DEFAULT_CURRENCY,
    language: null,
    hourlyRateCents: null,
    salaryCents: null,
    salaryDay: null,
    salaryRuleId: null,
    closingDay: null,
    ...changes,
  });
}

const SALARY_NAMES = ['salário', 'salario', 'salary'];
const isSalaryName = (s: string) => SALARY_NAMES.includes(s.trim().toLocaleLowerCase());

/** Receita fixa ativa com nome de salário, para oferecer o vínculo em vez de criar outra. */
export async function findSalaryLikeRule(): Promise<RecurringRule | null> {
  const rules = await listRecords<RecurringRule>('recurringRules', "type = 'income'", [], 'createdAt');
  const month = currentMonth();
  return rules.find((r) => isSalaryName(r.description) && (ruleAppliesTo(r, month) || r.startMonth > month)) ?? null;
}

/** Categoria de receita para o salário: a chamada "Salário" (em qualquer idioma) ou a primeira de receita. */
async function salaryCategoryId(): Promise<string | null> {
  const cats = await listRecords<Category>('categories', "type = 'income' AND archived = 0", [], 'createdAt');
  return (cats.find((c) => isSalaryName(c.name)) ?? cats.find((c) => c.icon === 'cash') ?? cats[0])?.id ?? null;
}

/**
 * Define o salário: cria ou atualiza a receita fixa (do mês atual em diante) e guarda
 * o vínculo nas preferências. `linkRuleId` usa uma receita fixa que já existia.
 */
export async function setSalary(
  userId: string,
  prefs: Preferences | null,
  input: { amountCents: number; day: number; name: string; linkRuleId?: string },
): Promise<void> {
  const ruleId = input.linkRuleId ?? prefs?.salaryRuleId ?? null;
  const rule = ruleId ? await getRecord<RecurringRule>('recurringRules', ruleId) : null;
  const month = currentMonth();
  let finalId: string;

  if (rule && !rule.deletedAt) {
    await updateRule(rule.id, {
      amountCents: input.amountCents,
      dayOfMonth: input.day,
      // Se estava encerrada ou pausada, volta a valer a partir deste mês.
      ...(rule.endMonth !== null && rule.endMonth < month ? { endMonth: null } : {}),
      ...(!rule.active ? { active: true } : {}),
    });
    finalId = rule.id;
  } else {
    const created = await createRule(
      {
        type: 'income',
        description: input.name,
        amountCents: input.amountCents,
        categoryId: await salaryCategoryId(),
        dayOfMonth: input.day,
        startMonth: month,
        endMonth: null,
      },
      { date: dateInMonth(month, input.day), paid: false, notes: null },
    );
    finalId = created.id;
  }

  await savePreferences(userId, { salaryCents: input.amountCents, salaryDay: input.day, salaryRuleId: finalId });
}

/** Remove o salário: a receita fixa deixa de valer a partir deste mês. */
export async function clearSalary(userId: string, prefs: Preferences | null): Promise<void> {
  if (prefs?.salaryRuleId) {
    const rule = await getRecord<RecurringRule>('recurringRules', prefs.salaryRuleId);
    if (rule && !rule.deletedAt) await endRuleFrom(rule.id, currentMonth());
  }
  await savePreferences(userId, { salaryCents: null, salaryDay: null, salaryRuleId: null });
}
