import { baseEnv, parseEnv } from '@mycash/shared';
import { z } from 'zod';

export const env = parseEnv(
  z.object({
    ...baseEnv,
    PORT: z.coerce.number().int().positive().default(3333),
    AUTH_URL: z.url().default('http://localhost:3001'),
    FINANCE_URL: z.url().default('http://localhost:3002'),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),
  }),
);
