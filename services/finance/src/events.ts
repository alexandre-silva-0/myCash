import type { EventBus, Logger } from '@mycash/shared';

import { ensureSeeded, purgeUser } from './sync/users.js';

/** Eventos vindos do serviço auth. Os handlers são idempotentes (a mensagem pode chegar mais de uma vez). */
export async function registerEventHandlers(bus: EventBus, log: Logger): Promise<void> {
  await bus.subscribe('finance.user-registered', 'user.registered', async ({ userId }) => {
    if (await ensureSeeded(userId)) log.info(`categorias padrão criadas para ${userId}`);
  });

  await bus.subscribe('finance.user-deleted', 'user.deleted', async ({ userId }) => {
    const removed = await purgeUser(userId);
    log.info(`dados do usuário ${userId} apagados (${removed} registros)`);
  });
}
