import { getDb, getMeta, setMeta } from '@/db/database';
import { emitDataChanged } from '@/db/events';
import { fromSqlRow, toSqlValue } from '@/db/repository';
import { TABLES, TABLE_BY_NAME, allColumns, type TableName } from '@/db/schema';
import { getCurrentLanguage } from '@/i18n/current';

type Row = Record<string, unknown>;

export type AuthRequest = <T>(
  path: string,
  opts?: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; timeoutMs?: number },
) => Promise<T>;

interface PushResponse {
  accepted: { table: TableName; id: string; serverVersion: number }[];
  rejected: {
    table: TableName;
    id: string;
    reason: 'invalid' | 'forbidden' | 'stale' | 'duplicate';
    message?: string;
    serverRow?: Row;
  }[];
  version: number;
}

interface PullResponse {
  changes: Record<string, Row[]>;
  version: number;
  hasMore: boolean;
}

export interface SyncResult {
  pushed: number;
  pulled: number;
  rejected: number;
}

const BATCH = 500;
const CURSOR_KEY = 'sync.version';

const isTable = (name: string): name is TableName => name in TABLE_BY_NAME;

/** Linha local -> formato da API. */
function toWire(table: TableName, row: Row): Row {
  const { dirty: _d, serverVersion: _v, ...rest } = fromSqlRow<Row>(table, row);
  return rest;
}

/** Grava a versão do servidor localmente, marcando como sincronizada. */
async function writeServerRow(table: TableName, row: Row): Promise<void> {
  const cols = allColumns(TABLE_BY_NAME[table]);
  const values = cols.map((c) => (c === 'dirty' ? 0 : toSqlValue(row[c])));
  await getDb().runAsync(
    `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    values,
  );
}

/** Envia as alterações pendentes (dirty = 1) em lotes. */
async function pushAll(request: AuthRequest): Promise<{ pushed: number; rejected: number }> {
  const db = getDb();
  let pushed = 0;
  let rejected = 0;

  for (let round = 0; round < 50; round++) {
    const changes: Record<string, Row[]> = {};
    // updatedAt enviado de cada registro: se o usuário editar durante o envio, continua pendente.
    const sentAt = new Map<string, string>();
    let count = 0;
    for (const t of TABLES) {
      if (count >= BATCH) break;
      const rows = await db.getAllAsync<Row>(`SELECT * FROM ${t.name} WHERE dirty = 1 LIMIT ?`, BATCH - count);
      if (!rows.length) continue;
      changes[t.name] = rows.map((r) => toWire(t.name, r));
      for (const r of rows) sentAt.set(`${t.name}|${r.id}`, r.updatedAt as string);
      count += rows.length;
    }
    if (count === 0) break;

    // lang: o servidor cria as categorias padrão nesse idioma na primeira sincronização.
    const res = await request<PushResponse>('/finance/sync/push', {
      method: 'POST',
      body: { changes, lang: getCurrentLanguage() },
      timeoutMs: 30_000,
    });
    const touched = new Set<TableName>();

    await db.withTransactionAsync(async () => {
      for (const a of res.accepted) {
        await db.runAsync(
          `UPDATE ${a.table} SET dirty = 0, serverVersion = ? WHERE id = ? AND updatedAt = ?`,
          a.serverVersion,
          a.id,
          sentAt.get(`${a.table}|${a.id}`) ?? '',
        );
      }
      for (const r of res.rejected) {
        if (!isTable(r.table)) continue;
        if ((r.reason === 'stale' || r.reason === 'duplicate') && r.serverRow) {
          // O servidor tem uma versão mais nova (stale) ou já tem esse lançamento com outro id (duplicate).
          if (r.reason === 'duplicate') await db.runAsync(`DELETE FROM ${r.table} WHERE id = ?`, r.id);
          await writeServerRow(r.table, r.serverRow);
          touched.add(r.table);
        } else {
          // Inválido/proibido: não adianta reenviar. Fica marcado para diagnóstico.
          await db.runAsync(`UPDATE ${r.table} SET dirty = 2 WHERE id = ?`, r.id);
          rejected += 1;
          console.warn(`[sync] ${r.table}/${r.id} rejeitado: ${r.reason} ${r.message ?? ''}`);
        }
      }
    });

    pushed += res.accepted.length;
    emitDataChanged([...touched], 'sync');
    if (res.accepted.length + res.rejected.length === 0) break;
  }
  return { pushed, rejected };
}

/** Baixa tudo que mudou no servidor desde o último cursor. */
async function pullAll(request: AuthRequest): Promise<number> {
  const db = getDb();
  let since = Number((await getMeta(CURSOR_KEY)) ?? 0);
  let pulled = 0;
  const touched = new Set<TableName>();

  for (;;) {
    const res = await request<PullResponse>(`/finance/sync/pull?since=${since}&limit=${BATCH}&lang=${getCurrentLanguage()}`, { timeoutMs: 30_000 });
    await db.withTransactionAsync(async () => {
      for (const [table, rows] of Object.entries(res.changes)) {
        if (!isTable(table)) continue;
        for (const row of rows) {
          const local = await db.getFirstAsync<{ dirty: number; updatedAt: string }>(
            `SELECT dirty, updatedAt FROM ${table} WHERE id = ?`,
            row.id as string,
          );
          // Alteração local pendente e mais recente: mantém a local (será enviada no próximo push).
          if (local && local.dirty === 1 && local.updatedAt > (row.updatedAt as string)) continue;
          await writeServerRow(table, row);
          touched.add(table);
          pulled += 1;
        }
      }
      await setMeta(CURSOR_KEY, String(res.version));
    });
    since = res.version;
    if (!res.hasMore) break;
  }

  emitDataChanged([...touched], 'sync');
  return pulled;
}

/** Push e depois pull. */
export async function runSync(request: AuthRequest): Promise<SyncResult> {
  const { pushed, rejected } = await pushAll(request);
  const pulled = await pullAll(request);
  return { pushed, pulled, rejected };
}

export async function countPending(): Promise<{ pending: number; rejected: number }> {
  const db = getDb();
  let pending = 0;
  let rejected = 0;
  for (const t of TABLES) {
    const row = await db.getFirstAsync<{ p: number; r: number }>(
      `SELECT SUM(dirty = 1) AS p, SUM(dirty = 2) AS r FROM ${t.name}`,
    );
    pending += row?.p ?? 0;
    rejected += row?.r ?? 0;
  }
  return { pending, rejected };
}
