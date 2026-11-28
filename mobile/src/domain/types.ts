import type { BaseRecord } from '@/db/repository';

export type EntryType = 'income' | 'expense';
/** fixed = gerado por regra de gasto fixo; variable = gasto avulso/parcelado; income = receita. */
export type TransactionKind = 'fixed' | 'variable' | 'income';

export interface Category extends BaseRecord {
  name: string;
  type: EntryType;
  color: string;
  icon: string;
  archived: boolean;
}

export interface RecurringRule extends BaseRecord {
  type: EntryType;
  description: string;
  amountCents: number;
  categoryId: string | null;
  dayOfMonth: number;
  startMonth: string;
  endMonth: string | null;
  active: boolean;
}

export interface Transaction extends BaseRecord {
  type: EntryType;
  kind: TransactionKind;
  description: string;
  amountCents: number;
  categoryId: string | null;
  date: string;
  competenceMonth: string;
  paid: boolean;
  notes: string | null;
  recurringId: string | null;
  installmentGroupId: string | null;
  installmentNumber: number | null;
  installmentTotal: number | null;
}
