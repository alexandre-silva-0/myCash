import type { ServerResponse } from 'node:http';

import { createLogger, finalizeApp, handleShutdown } from '@mycash/shared';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { createProxyMiddleware } from 'http-proxy-middleware';

import { env } from './env.js';

const log = createLogger('gateway');

const services = {
  auth: env.AUTH_URL,
  finance: env.FINANCE_URL,
} as const;

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors());
app.use(
  rateLimit({
    windowMs: 60_000,
    limit: env.RATE_LIMIT_PER_MINUTE,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Muitas requisições; tente novamente em instantes' },
  }),
);

// Estado agregado: gateway + /health de cada serviço.
app.get('/health', async (_req, res) => {
  const entries = await Promise.all(
    Object.entries(services).map(async ([name, url]) => {
      try {
        const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
        return [name, await r.json()] as const;
      } catch {
        return [name, { service: name, status: 'down' }] as const;
      }
    }),
  );
  const result = Object.fromEntries(entries);
  const ok = entries.every(([, s]) => (s as { status: string }).status === 'ok');
  res.status(ok ? 200 : 503).json({ gateway: 'ok', services: result });
});

// Proxy: /auth/* -> auth, /finance/* -> finance (o prefixo é removido).
// Etapa 2: validar o JWT aqui antes de encaminhar para /finance e /auth/me.
for (const [name, target] of Object.entries(services)) {
  app.use(
    `/${name}`,
    createProxyMiddleware({
      target,
      changeOrigin: true,
      xfwd: true,
      on: {
        error: (err, _req, res) => {
          const code = (err as NodeJS.ErrnoException).code ?? err.message;
          log.warn(`falha ao encaminhar para ${name}: ${code}`);
          if ('writeHead' in res && !res.headersSent) {
            (res as ServerResponse)
              .writeHead(503, { 'Content-Type': 'application/json' })
              .end(JSON.stringify({ error: `Serviço ${name} indisponível` }));
          }
        },
      },
    }),
  );
}

finalizeApp(app, log);

const server = app.listen(env.PORT, '0.0.0.0', () => log.info(`ouvindo em http://localhost:${env.PORT}`));
handleShutdown(server, log, []);
