import { getAuth, requireAuth, type AccessTokenVerifier } from '@mycash/shared';
import { Router } from 'express';
import { z } from 'zod';

import { parseLanguage } from './default-categories.js';
import { Categories } from './sync/models.js';
import { pullChanges, pushChanges } from './sync/service.js';
import { SYNC_TABLES } from './sync/tables.js';
import { ensureSeeded, rejectDeletedUsers } from './sync/users.js';

const MAX_PUSH_ROWS = 1000;

const pushSchema = z.object({
  /** Idioma do app: usado só para criar as categorias padrão na primeira sincronização. */
  lang: z.string().max(5).optional(),
  changes: z
    .object(Object.fromEntries(SYNC_TABLES.map((t) => [t.key, z.array(z.unknown()).optional()])))
    .refine(
      (c) => Object.values(c).reduce((n, rows) => n + (rows?.length ?? 0), 0) <= MAX_PUSH_ROWS,
      `Envie no máximo ${MAX_PUSH_ROWS} registros por vez`,
    ),
});

const pullSchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
  lang: z.string().max(5).optional(),
});

export function financeRouter(verifyAccessToken: AccessTokenVerifier): Router {
  const router = Router();
  router.use(requireAuth(verifyAccessToken));
  router.use(rejectDeletedUsers((res) => getAuth(res).userId));

  /** App -> servidor: registros criados/alterados/excluídos no aparelho. */
  router.post('/sync/push', async (req, res) => {
    const { changes, lang } = pushSchema.parse(req.body);
    const { userId } = getAuth(res);
    await ensureSeeded(userId, parseLanguage(lang));
    res.json(await pushChanges(userId, changes as Record<string, unknown[]>));
  });

  /** Servidor -> app: tudo que mudou depois da versão `since`. */
  router.get('/sync/pull', async (req, res) => {
    const { since, limit, lang } = pullSchema.parse(req.query);
    const { userId } = getAuth(res);
    await ensureSeeded(userId, parseLanguage(lang));
    res.json(await pullChanges(userId, since, limit));
  });

  // Leitura direta, útil para conferir a integração.
  router.get('/categories', async (_req, res) => {
    const categories = await Categories.findAll({
      where: { userId: getAuth(res).userId, deletedAt: null },
      attributes: { exclude: ['userId'] },
      order: [
        ['type', 'ASC'],
        ['name', 'ASC'],
      ],
    });
    res.json({ categories });
  });

  return router;
}
