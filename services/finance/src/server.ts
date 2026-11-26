import {
  EventBus,
  checkDb,
  createAccessTokenVerifier,
  createLogger,
  createServiceApp,
  finalizeApp,
  handleShutdown,
  loadPem,
  startDatabase,
} from '@mycash/shared';

import { sequelize } from './db.js';
import { env } from './env.js';
import { registerEventHandlers } from './events.js';
import { migrations } from './migrations.js';
import { financeRouter } from './routes.js';

const log = createLogger('finance');
const bus = new EventBus(env.RABBITMQ_URL, log);
const verifyAccessToken = await createAccessTokenVerifier(loadPem(env.JWT_PUBLIC_KEY));

const app = createServiceApp('finance', async () => ({
  mysql: await checkDb(sequelize),
  rabbitmq: bus.connected ? 'ok' : 'down',
}));

app.use(financeRouter(verifyAccessToken));

finalizeApp(app, log);

const server = app.listen(env.PORT, () => log.info(`ouvindo na porta ${env.PORT}`));
await startDatabase(sequelize, migrations, log);
// Só consome eventos depois que as tabelas existem.
await registerEventHandlers(bus, log);
bus.start();

handleShutdown(server, log, [() => bus.stop(), () => sequelize.close()]);
