import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import { ZodError } from 'zod';

import type { Logger } from './logger.js';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Código estável para o app tratar o erro (ex.: REFRESH_INVALID). */
    public readonly code?: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export type DependencyStatus = Record<string, 'ok' | 'down'>;

/** App Express padrão de um serviço, já com `/health`. */
export function createServiceApp(service: string, healthCheck: () => Promise<DependencyStatus>): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', async (_req, res) => {
    const deps = await healthCheck();
    const ok = Object.values(deps).every((s) => s === 'ok');
    res.status(ok ? 200 : 503).json({ service, status: ok ? 'ok' : 'degraded', deps });
  });

  return app;
}

/** Registra 404 e tratamento de erros. Chamar depois de todas as rotas. */
export function finalizeApp(app: Express, log: Logger): void {
  app.use((_req, res) => {
    res.status(404).json({ error: 'Rota não encontrada' });
  });

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code, details: err.details });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({
        error: err.issues[0]?.message ?? 'Dados inválidos',
        code: 'VALIDATION',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }
    log.error(err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  };
  app.use(errorHandler);
}
