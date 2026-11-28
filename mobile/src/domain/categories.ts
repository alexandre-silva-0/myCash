import { getDb } from '@/db/database';
import { deleteRecord, insertRecord, listRecords, updateRecord } from '@/db/repository';

import type { Category, EntryType } from './types';

export function listCategories(includeArchived = false): Promise<Category[]> {
  return listRecords<Category>('categories', includeArchived ? '1 = 1' : 'archived = 0', [], 'type DESC, name COLLATE NOCASE');
}

export function categoriesOfType(type: EntryType): Promise<Category[]> {
  return listRecords<Category>('categories', 'archived = 0 AND type = ?', [type], 'name COLLATE NOCASE');
}

export interface CategoryInput {
  name: string;
  type: EntryType;
  color: string;
  icon: string;
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  return insertRecord<Category>('categories', { ...input, archived: false });
}

export async function updateCategory(id: string, changes: Partial<CategoryInput & { archived: boolean }>): Promise<void> {
  await updateRecord<Category>('categories', id, changes);
}

/** Quantos lançamentos e regras usam a categoria. */
export async function categoryUsage(id: string): Promise<number> {
  const row = await getDb().getFirstAsync<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM transactions WHERE categoryId = ? AND deletedAt IS NULL)
          + (SELECT COUNT(*) FROM recurringRules WHERE categoryId = ? AND deletedAt IS NULL) AS n`,
    id,
    id,
  );
  return row?.n ?? 0;
}

/** Categoria em uso é arquivada (some das opções, mas os lançamentos antigos mantêm o nome); senão é excluída. */
export async function removeCategory(id: string): Promise<'archived' | 'deleted'> {
  if ((await categoryUsage(id)) > 0) {
    await updateCategory(id, { archived: true });
    return 'archived';
  }
  await deleteRecord('categories', id);
  return 'deleted';
}
