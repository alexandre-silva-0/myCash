import { Sequelize } from 'sequelize';

export interface DbConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export function createSequelize(cfg: DbConfig): Sequelize {
  return new Sequelize(cfg.database, cfg.user, cfg.password, {
    host: cfg.host,
    port: cfg.port,
    dialect: 'mysql',
    timezone: '-03:00',
    logging: false,
    define: {
      underscored: true,
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
    },
  });
}

export async function checkDb(sequelize: Sequelize): Promise<'ok' | 'down'> {
  try {
    await sequelize.authenticate();
    return 'ok';
  } catch {
    return 'down';
  }
}
