import { randomUUID } from 'expo-crypto';

import { getDb } from './database';
import { emitDataChanged } from './events';
import { TABLE_BY_NAME, type TableName } from './schema';

/**
 * Leitura e escrita local. Toda escrita marca o registro como pendente (dirty = 1)
 * e avisa a sincronização, que envia ao servidor quando houver conexão.
 */
export interface BaseRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type NewRecord<T extends BaseRecord> = Omit<T, keyof BaseRecord> & { id?: string };

type SqlValue = string | number | null;
type Row = Record<string, unknown>;

const nowIso = () => new Date().toISOString();

/** SQLite guarda booleanos como 0/1. */
export function fromSqlRow<T>(table: TableName, row: Row): T {
  const out: Row = { ...row };
  for (const col of TABLE_BY_NAME[table].columns) {
    if (col.type === 'bool' && out[col.name] !== null && out[col.name] !== undefined) out[col.name] = out[col.name] === 1;
  }
  return out as T;
}

export function toSqlValue(v: unknown): SqlValue {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number' || typeof v === 'string') return v;
  return String(v);
}

/** Lista registros não excluídos. `where` é SQL com placeholders `?` (ex.: "competenceMonth = ?"). */
export async function listRecords<T extends BaseRecord>(
  table: TableName,
  where = '1 = 1',
  params: SqlValue[] = [],
  orderBy = 'createdAt',
): Promise<T[]> {
  const rows = await getDb().getAllAsync<Row>(
    `SELECT * FROM ${table} WHERE deletedAt IS NULL AND (${where}) ORDER BY ${orderBy}`,
    params,
  );
  return rows.map((r) => fromSqlRow<T>(table, r));
}

export async function getRecord<T extends BaseRecord>(table: TableName, id: string): Promise<T | null> {
  const row = await getDb().getFirstAsync<Row>(`SELECT * FROM ${table} WHERE id = ?`, id);
  return row ? fromSqlRow<T>(table, row) : null;
}

export interface WriteOptions {
  /** Não avisa telas/sincronização (quem chamou avisa uma vez no fim, com notifyChanged). */
  silent?: boolean;
}

export interface InsertOptions extends WriteOptions {
  /**
   * Data de alteração gravada. Lançamentos gerados automaticamente usam uma data antiga,
   * para que qualquer edição real (deste ou de outro aparelho) vença o conflito.
   */
  updatedAt?: string;
}

/** Avisa telas e sincronização depois de escritas silenciosas. */
export function notifyChanged(tables: TableName[]): void {
  emitDataChanged(tables, 'local');
}

/** Executa várias escritas numa transação do SQLite. */
export async function inTransaction(fn: () => Promise<void>): Promise<void> {
  await getDb().withTransactionAsync(fn);
}

/** Cria um registro local. */
export async function insertRecord<T extends BaseRecord>(
  table: TableName,
  data: NewRecord<T>,
  opts: InsertOptions = {},
): Promise<T> {
  const now = nowIso();
  const record = {
    ...data,
    id: data.id ?? randomUUID(),
    createdAt: now,
    updatedAt: opts.updatedAt ?? now,
    deletedAt: null,
  } as unknown as T;
  const def = TABLE_BY_NAME[table];
  const cols = ['id', 'createdAt', 'updatedAt', 'deletedAt', ...def.columns.map((c) => c.name)];
  const values = cols.map((c) => toSqlValue((record as Row)[c]));
  await getDb().runAsync(
    `INSERT INTO ${table} (${cols.join(', ')}, dirty) VALUES (${cols.map(() => '?').join(', ')}, 1)`,
    values,
  );
  if (!opts.silent) emitDataChanged([table], 'local');
  return record;
}

/** Altera campos de um registro local. */
export async function updateRecord<T extends BaseRecord>(
  table: TableName,
  id: string,
  changes: Partial<Omit<T, keyof BaseRecord>>,
  opts: WriteOptions = {},
): Promise<void> {
  const allowed = new Set(TABLE_BY_NAME[table].columns.map((c) => c.name));
  const entries = Object.entries(changes).filter(([k]) => allowed.has(k));
  const sets = [...entries.map(([k]) => `${k} = ?`), 'updatedAt = ?', 'dirty = 1'];
  await getDb().runAsync(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`, [
    ...entries.map(([, v]) => toSqlValue(v)),
    nowIso(),
    id,
  ]);
  if (!opts.silent) emitDataChanged([table], 'local');
}

/** Exclusão lógica: o registro some das listas e a exclusão é sincronizada. */
export async function deleteRecord(table: TableName, id: string, opts: WriteOptions = {}): Promise<void> {
  const now = nowIso();
  await getDb().runAsync(`UPDATE ${table} SET deletedAt = ?, updatedAt = ?, dirty = 1 WHERE id = ?`, now, now, id);
  if (!opts.silent) emitDataChanged([table], 'local');
}

/** Desfaz uma exclusão lógica, aplicando também `changes`. */
export async function restoreRecord<T extends BaseRecord>(
  table: TableName,
  id: string,
  changes: Partial<Omit<T, keyof BaseRecord>>,
  opts: WriteOptions = {},
): Promise<void> {
  const allowed = new Set(TABLE_BY_NAME[table].columns.map((c) => c.name));
  const entries = Object.entries(changes).filter(([k]) => allowed.has(k));
  const sets = [...entries.map(([k]) => `${k} = ?`), 'deletedAt = NULL', 'updatedAt = ?', 'dirty = 1'];
  await getDb().runAsync(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`, [
    ...entries.map(([, v]) => toSqlValue(v)),
    nowIso(),
    id,
  ]);
  if (!opts.silent) emitDataChanged([table], 'local');
}

/** Se existe um registro com esse id, inclusive excluído. */
export async function recordExists(table: TableName, id: string): Promise<boolean> {
  const row = await getDb().getFirstAsync<{ id: string }>(`SELECT id FROM ${table} WHERE id = ?`, id);
  return row !== null;
}
