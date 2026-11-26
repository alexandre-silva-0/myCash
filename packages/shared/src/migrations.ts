import type { QueryInterface, Sequelize } from 'sequelize';
import { SequelizeStorage, Umzug } from 'umzug';

import type { Logger } from './logger.js';

export interface Migration {
  name: string;
  up: (params: { context: QueryInterface }) => Promise<unknown>;
  down?: (params: { context: QueryInterface }) => Promise<unknown>;
}

const RETRY_DELAY_MS = 5000;

/**
 * Conecta no MySQL e aplica as migrations pendentes.
 * Se o banco ainda não estiver de pé, tenta de novo a cada 5s.
 */
export async function startDatabase(sequelize: Sequelize, migrations: Migration[], log: Logger): Promise<void> {
  const umzug = new Umzug({
    migrations,
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize, tableName: 'migrations' }),
    logger: undefined,
  });

  for (;;) {
    try {
      await sequelize.authenticate();
      const applied = await umzug.up();
      for (const m of applied) log.info(`migration aplicada: ${m.name}`);
      log.info('MySQL pronto');
      return;
    } catch (err) {
      const e = err as NodeJS.ErrnoException & { parent?: NodeJS.ErrnoException };
      log.warn(`MySQL indisponível (${e.parent?.code ?? e.code ?? e.message}); nova tentativa em 5s`);
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  }
}
