import type { EventBus, Logger } from '@mycash/shared';

/** Eventos vindos do serviço auth. */
export async function registerEventHandlers(bus: EventBus, log: Logger): Promise<void> {
  await bus.subscribe('finance.user-registered', 'user.registered', async (payload) => {
    // Etapa 2/4: criar as categorias padrão do usuário.
    log.info(`user.registered recebido para ${payload.userId}`);
  });

  await bus.subscribe('finance.user-deleted', 'user.deleted', async (payload) => {
    // Etapa 2: apagar todos os dados financeiros do usuário.
    log.info(`user.deleted recebido para ${payload.userId}`);
  });
}
