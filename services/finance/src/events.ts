import type { EventBus, Logger } from '@mycash/shared';

import { parseLanguage } from './default-categories.js';
import { ensureSeeded, purgeUser } from './sync/users.js';

/** Eventos vindos do serviço auth. Os handlers são idempotentes (a mensagem pode chegar mais de uma vez). */
export async function registerEventHandlers(bus: EventBus, log: Logger): Promise<void> {
  await bus.subscribe('finance.user-registered', 'user.registered', async ({ userId, language }) => {
    if (await ensureSeeded(userId, parseLanguage(language))) log.info(`categorias padrão criadas para ${userId}`);
  });

  await bus.subscribe('finance.user-deleted', 'user.deleted', async ({ userId }) => {
    const removed = await purgeUser(userId);
    log.info(`dados do usuário ${userId} apagados (${removed} registros)`);
  });
}
