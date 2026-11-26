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
  startOutboxRelay,
} from '@mycash/shared';

import { sequelize } from './db.js';
import { env } from './env.js';
import { migrations } from './migrations.js';
import './models.js';
import { authRouter } from './routes.js';

const log = createLogger('auth');
const bus = new EventBus(env.RABBITMQ_URL, log);
const verifyAccessToken = await createAccessTokenVerifier(loadPem(env.JWT_PUBLIC_KEY));

const app = createServiceApp('auth', async () => ({
  mysql: await checkDb(sequelize),
  rabbitmq: bus.connected ? 'ok' : 'down',
}));

app.use(authRouter(verifyAccessToken));

finalizeApp(app, log);

const server = app.listen(env.PORT, () => log.info(`ouvindo na porta ${env.PORT}`));
bus.start();
await startDatabase(sequelize, migrations, log);
const stopRelay = startOutboxRelay(bus, log);

handleShutdown(server, log, [async () => stopRelay(), () => bus.stop(), () => sequelize.close()]);
