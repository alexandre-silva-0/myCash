import { baseEnv, dbEnv, jwtPublicEnv, parseEnv, rabbitEnv } from '@mycash/shared';
import { z } from 'zod';

export const env = parseEnv(
  z.object({
    ...baseEnv,
    ...dbEnv,
    ...rabbitEnv,
    ...jwtPublicEnv,
    PORT: z.coerce.number().int().positive().default(3001),
    DB_NAME: z.string().default('mycash_auth'),
    DB_USER: z.string().default('auth_svc'),
    DB_PASSWORD: z.string().default('auth_dev_pw'),
    JWT_PRIVATE_KEY: z.string().default('../../keys/jwt-private.pem'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
    // Client IDs OAuth aceitos no login com Google, separados por vírgula (Web e Android).
    GOOGLE_CLIENT_IDS: z
      .string()
      .default('')
      .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean)),
  }),
);
