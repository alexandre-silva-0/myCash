import { Op, type FindOptions } from 'sequelize';

import { sequelize } from '../db.js';
import { syncModels, type SyncModel } from './models.js';
import { SYNC_TABLES, syncEnvelope, type SyncTable } from './tables.js';
import { VersionAllocator, currentVersion } from './versions.js';

type Row = Record<string, unknown>;

/** findAll com raw: true devolve objetos simples (a tipagem do Sequelize não reflete isso). */
const findRaw = async (Model: SyncModel, options: FindOptions): Promise<Row[]> =>
  (await Model.findAll({ ...options, raw: true })) as unknown as Row[];

export interface Rejection {
  table: string;
  id: string;
  /** invalid: dados inválidos · forbidden: id de outro usuário · stale: o servidor tem versão mais nova · duplicate: lançamento recorrente já existe com outro id */
  reason: 'invalid' | 'forbidden' | 'stale' | 'duplicate';
  message?: string;
  /** Versão do servidor, para o app aplicar no lugar da local (stale/duplicate). */
  serverRow?: Row;
}

export interface PushResult {
  accepted: Array<{ table: string; id: string; serverVersion: number }>;
  rejected: Rejection[];
  version: number;
}

/** Linha do banco -> formato da API (datas ISO, booleanos, sem userId). */
function toWire(t: SyncTable, raw: Row): Row {
  const { userId: _u, serverUpdatedAt: _s, ...rest } = raw;
  const out: Row = { ...rest, serverVersion: Number(rest.serverVersion) };
  for (const k of ['createdAt', 'updatedAt', 'deletedAt']) {
    const v = out[k];
    out[k] = v instanceof Date ? v.toISOString() : (v ?? null);
  }
  for (const b of t.booleans) out[b] = Boolean(out[b]);
  return out;
}

/** Atributos atualizados num upsert: tudo menos chave, dono e data de criação. */
const updatableFields = (t: SyncTable) => [
  ...Object.keys(t.attributes),
  'updatedAt',
  'deletedAt',
  'serverUpdatedAt',
  'serverVersion',
];

/**
 * Aplica as alterações enviadas pelo app. Conflito: vence o `updatedAt` mais recente
 * (hora da alteração no aparelho). Tudo numa transação, com as escritas do usuário serializadas.
 */
export async function pushChanges(userId: string, changes: Record<string, unknown[]>): Promise<PushResult> {
  const result: PushResult = { accepted: [], rejected: [], version: 0 };

  // 1. Validação (fora da transação)
  const valid = new Map<string, Row[]>();
  for (const t of SYNC_TABLES) {
    const schema = syncEnvelope.extend(t.schema.shape);
    const rows: Row[] = [];
    for (const raw of changes[t.key] ?? []) {
      const parsed = schema.safeParse(raw);
      if (parsed.success) rows.push(parsed.data);
      else {
        const id = typeof (raw as Row)?.id === 'string' ? ((raw as Row).id as string) : '?';
        const issue = parsed.error.issues[0];
        result.rejected.push({ table: t.key, id, reason: 'invalid', message: `${issue?.path.join('.')}: ${issue?.message}` });
      }
    }
    if (rows.length) valid.set(t.key, rows);
  }

  // 2. Gravação
  await sequelize.transaction(async (transaction) => {
    const versions = await VersionAllocator.lock(userId, transaction);
    const now = new Date();

    for (const t of SYNC_TABLES) {
      const rows = valid.get(t.key);
      if (!rows) continue;
      const Model = syncModels[t.key]!;

      const existing = await findRaw(Model, { where: { id: rows.map((r) => r.id as string) }, transaction });
      const byId = new Map(existing.map((e) => [e.id as string, e]));

      // Lançamentos de gasto fixo: um por regra e mês, mesmo que dois aparelhos gerem ids diferentes.
      const recurringTaken = new Map<string, Row>();
      if (t.key === 'transactions') {
        const keys = rows.filter((r) => r.recurringId).map((r) => ({ recurringId: r.recurringId, competenceMonth: r.competenceMonth }));
        if (keys.length) {
          const found = await findRaw(Model, { where: { userId, [Op.or]: keys }, transaction });
          for (const f of found) recurringTaken.set(`${f.recurringId}|${f.competenceMonth}`, f);
        }
      }

      const toWrite: Row[] = [];
      for (const row of rows) {
        const id = row.id as string;
        const current = byId.get(id);
        if (current && current.userId !== userId) {
          result.rejected.push({ table: t.key, id, reason: 'forbidden' });
          continue;
        }
        if (current && new Date(current.updatedAt as Date) > new Date(row.updatedAt as string)) {
          result.rejected.push({ table: t.key, id, reason: 'stale', serverRow: toWire(t, current) });
          continue;
        }
        if (row.recurringId) {
          const k = `${row.recurringId}|${row.competenceMonth}`;
          const taken = recurringTaken.get(k);
          if (taken && taken.id !== id) {
            result.rejected.push({ table: t.key, id, reason: 'duplicate', serverRow: toWire(t, taken) });
            continue;
          }
          recurringTaken.set(k, row);
        }
        // Campo que o app não enviou (versão antiga, anterior à coluna) mantém o valor do servidor,
        // em vez de virar null no upsert.
        const kept: Row = {};
        if (current) for (const k of Object.keys(t.attributes)) if (!(k in row)) kept[k] = current[k];
        const serverVersion = versions.next();
        toWrite.push({ ...kept, ...row, userId, serverUpdatedAt: now, serverVersion });
        result.accepted.push({ table: t.key, id, serverVersion });
      }

      if (toWrite.length) {
        await Model.bulkCreate(toWrite, { updateOnDuplicate: updatableFields(t), transaction });
      }
    }

    await versions.save();
    result.version = versions.value;
  });

  return result;
}

export interface PullResult {
  changes: Record<string, Row[]>;
  /** Cursor para a próxima chamada (`since`). */
  version: number;
  hasMore: boolean;
}

/** Tudo que mudou para o usuário depois de `since`, incluindo exclusões (deletedAt). */
export async function pullChanges(userId: string, since: number, limit: number): Promise<PullResult> {
  // Lê a versão confirmada ANTES das tabelas: nada acima dela entra neste lote.
  const ceiling = await currentVersion(userId);
  const perTable = await Promise.all(
    SYNC_TABLES.map(async (t) => ({
      t,
      rows: await findRaw(syncModels[t.key]!, {
        where: { userId, serverVersion: { [Op.gt]: since, [Op.lte]: ceiling } },
        order: [['serverVersion', 'ASC']],
        limit,
      }),
    })),
  );

  // Se alguma tabela encheu o lote, corta todas na menor última versão entre as cheias.
  let cutoff = ceiling;
  let hasMore = false;
  for (const { rows } of perTable) {
    if (rows.length === limit) {
      hasMore = true;
      cutoff = Math.min(cutoff, Number(rows[rows.length - 1]!.serverVersion));
    }
  }

  const changes: Record<string, Row[]> = {};
  for (const { t, rows } of perTable) {
    changes[t.key] = rows.filter((r) => Number(r.serverVersion) <= cutoff).map((r) => toWire(t, r));
  }
  return { changes, version: Math.max(cutoff, since), hasMore };
}
