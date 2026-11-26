import { baseEnv, dbEnv, parseEnv, rabbitEnv } from '@mycash/shared';
import { z } from 'zod';

export const env = parseEnv(
  z.object({
    ...baseEnv,
    ...dbEnv,
    ...rabbitEnv,
    PORT: z.coerce.number().int().positive().default(3001),
    DB_NAME: z.string().default('mycash_auth'),
    DB_USER: z.string().default('auth_svc'),
    DB_PASSWORD: z.string().default('auth_dev_pw'),
  }),
);
