import { getAuth, requireAuth, type AccessTokenVerifier } from '@mycash/shared';
import { Router } from 'express';

import { Category } from './models.js';

export function financeRouter(verifyAccessToken: AccessTokenVerifier): Router {
  const router = Router();
  router.use(requireAuth(verifyAccessToken));

  // Leitura direta, útil para conferir a integração. Na etapa 3 o app passa a usar /sync.
  router.get('/categories', async (_req, res) => {
    const categories = await Category.findAll({
      where: { userId: getAuth(res).userId, deletedAt: null },
      order: [
        ['type', 'ASC'],
        ['name', 'ASC'],
      ],
    });
    res.json({ categories });
  });

  return router;
}
