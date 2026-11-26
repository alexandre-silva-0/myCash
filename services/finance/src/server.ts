import {
  EventBus,
  checkDb,
  createLogger,
  createSequelize,
  createServiceApp,
  finalizeApp,
  handleShutdown,
} from '@mycash/shared';

import { env } from './env.js';
import { registerEventHandlers } from './events.js';

const log = createLogger('finance');

const sequelize = createSequelize({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
});

const bus = new EventBus(env.RABBITMQ_URL, log);

const app = createServiceApp('finance', async () => ({
  mysql: await checkDb(sequelize),
  rabbitmq: bus.connected ? 'ok' : 'down',
}));

// Etapa 3: rotas /sync/push e /sync/pull.

finalizeApp(app, log);

const server = app.listen(env.PORT, () => log.info(`ouvindo na porta ${env.PORT}`));
await registerEventHandlers(bus, log);
bus.start();
handleShutdown(server, log, [() => bus.stop(), () => sequelize.close()]);
