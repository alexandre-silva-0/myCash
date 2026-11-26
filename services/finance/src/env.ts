import { baseEnv, dbEnv, jwtPublicEnv, parseEnv, rabbitEnv } from '@mycash/shared';
import { z } from 'zod';

export const env = parseEnv(
  z.object({
    ...baseEnv,
    ...dbEnv,
    ...rabbitEnv,
    ...jwtPublicEnv,
    PORT: z.coerce.number().int().positive().default(3002),
    DB_NAME: z.string().default('mycash_finance'),
    DB_USER: z.string().default('finance_svc'),
    DB_PASSWORD: z.string().default('finance_dev_pw'),
  }),
);
