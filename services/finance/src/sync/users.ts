import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';
import { QueryTypes } from 'sequelize';

import { sequelize } from '../db.js';
import { defaultCategories, type Language } from '../default-categories.js';
import { Categories, syncModels } from './models.js';
import { VersionAllocator } from './versions.js';

/**
 * Cria as categorias padrão do usuário na primeira vez que ele aparece no finance
 * (pelo evento user.registered ou pela primeira sincronização — o que vier antes).
 * Idempotente: o lock em user_sync_state garante uma única criação.
 * Os nomes saem no idioma do app de quem criou a conta.
 */
export async function ensureSeeded(userId: string, lang: Language = 'pt'): Promise<boolean> {
  const [state] = await sequelize.query('SELECT 1 FROM user_sync_state WHERE user_id = ?', {
    replacements: [userId],
    type: QueryTypes.SELECT,
  });
  if (state) return false;

  return sequelize.transaction(async (transaction) => {
    const versions = await VersionAllocator.lock(userId, transaction);
    if (versions.value > 0 || (await Categories.count({ where: { userId }, transaction })) > 0) {
      await versions.save();
      return false;
    }
    const now = new Date();
    await Categories.bulkCreate(
      defaultCategories(lang).map((c) => ({
        id: randomUUID(),
        userId,
        ...c,
        archived: false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        serverUpdatedAt: now,
        serverVersion: versions.next(),
      })),
      { transaction },
    );
    await versions.save();
    return true;
  });
}

/** Apaga todos os dados financeiros e registra a conta como excluída. */
export async function purgeUser(userId: string): Promise<number> {
  let removed = 0;
  await sequelize.transaction(async (transaction) => {
    for (const Model of Object.values(syncModels)) {
      removed += await Model.destroy({ where: { userId }, transaction });
    }
    await sequelize.query('DELETE FROM user_sync_state WHERE user_id = ?', { replacements: [userId], transaction });
    await sequelize.query('INSERT IGNORE INTO deleted_users (user_id, deleted_at) VALUES (?, ?)', {
      replacements: [userId, new Date()],
      transaction,
    });
  });
  return removed;
}

export async function isDeleted(userId: string): Promise<boolean> {
  const rows = await sequelize.query('SELECT 1 FROM deleted_users WHERE user_id = ?', {
    replacements: [userId],
    type: QueryTypes.SELECT,
  });
  return rows.length > 0;
}

/**
 * Recusa requisições de contas já excluídas: o access token continua válido
 * por até 15 min após a exclusão e não pode recriar dados.
 */
export function rejectDeletedUsers(getUserId: (res: Parameters<RequestHandler>[1]) => string): RequestHandler {
  return async (_req, res, next) => {
    if (await isDeleted(getUserId(res))) {
      res.status(401).json({ error: 'Esta conta foi excluída', code: 'ACCOUNT_DELETED' });
      return;
    }
    next();
  };
}
