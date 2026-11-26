import { createSequelize } from '@mycash/shared';

import { env } from './env.js';

export const sequelize = createSequelize({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
});
