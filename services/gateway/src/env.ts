import { baseEnv, jwtPublicEnv, parseEnv } from '@mycash/shared';
import { z } from 'zod';

export const env = parseEnv(
  z.object({
    ...baseEnv,
    ...jwtPublicEnv,
    PORT: z.coerce.number().int().positive().default(3333),
    AUTH_URL: z.url().default('http://localhost:3001'),
    FINANCE_URL: z.url().default('http://localhost:3002'),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),
    // Limite mais rígido para login/cadastro/refresh (por IP)
    AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(20),
    // Nº de proxies reversos na frente (Caddy, Nginx, Cloudflare Tunnel) para enxergar o IP real.
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  }),
);
