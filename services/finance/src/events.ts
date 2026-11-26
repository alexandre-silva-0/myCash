import { randomUUID } from 'node:crypto';

import type { EventBus, Logger } from '@mycash/shared';

import { sequelize } from './db.js';
import { DEFAULT_CATEGORIES } from './default-categories.js';
import { Category } from './models.js';

/** Eventos vindos do serviço auth. Os handlers são idempotentes (a mensagem pode chegar mais de uma vez). */
export async function registerEventHandlers(bus: EventBus, log: Logger): Promise<void> {
  await bus.subscribe('finance.user-registered', 'user.registered', async ({ userId }) => {
    await sequelize.transaction(async (transaction) => {
      const existing = await Category.count({ where: { userId }, transaction });
      if (existing > 0) return;
      const now = new Date();
      await Category.bulkCreate(
        DEFAULT_CATEGORIES.map((c) => ({
          id: randomUUID(),
          userId,
          ...c,
          archived: false,
          createdAt: now,
          updatedAt: now,
          serverUpdatedAt: now,
          deletedAt: null,
        })),
        { transaction },
      );
    });
    log.info(`categorias padrão criadas para ${userId}`);
  });

  await bus.subscribe('finance.user-deleted', 'user.deleted', async ({ userId }) => {
    const removed = await Category.destroy({ where: { userId } });
    log.info(`dados do usuário ${userId} apagados (${removed} categorias)`);
  });
}
