import * as SQLite from 'expo-sqlite';

import { LOCAL_MIGRATIONS } from './schema';

/**
 * Um arquivo SQLite por usuário. Ao sair da conta o arquivo é apagado,
 * para os dados não ficarem no aparelho (ex.: celular compartilhado).
 */
let current: { userId: string; db: SQLite.SQLiteDatabase } | null = null;

const fileName = (userId: string) => `mycash-${userId}.db`;

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < LOCAL_MIGRATIONS.length) {
    const sql = LOCAL_MIGRATIONS[version]!;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
    version += 1;
  }
}

export async function openUserDatabase(userId: string): Promise<SQLite.SQLiteDatabase> {
  if (current?.userId === userId) return current.db;
  await closeDatabase();
  const db = await SQLite.openDatabaseAsync(fileName(userId));
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await migrate(db);
  current = { userId, db };
  return db;
}

export function getDb(): SQLite.SQLiteDatabase {
  if (!current) throw new Error('Banco local não aberto');
  return current.db;
}

export function hasDb(): boolean {
  return current !== null;
}

export async function closeDatabase(): Promise<void> {
  if (!current) return;
  const { db } = current;
  current = null;
  await db.closeAsync().catch(() => {});
}

export async function deleteUserDatabase(userId: string): Promise<void> {
  if (current?.userId === userId) await closeDatabase();
  await SQLite.deleteDatabaseAsync(fileName(userId)).catch(() => {});
}

export async function getMeta(key: string): Promise<string | null> {
  const row = await getDb().getFirstAsync<{ value: string | null }>('SELECT value FROM meta WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await getDb().runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
}
