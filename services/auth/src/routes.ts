import { randomUUID } from 'node:crypto';

import { HttpError, enqueueEvent, getAuth, requireAuth, type AccessTokenVerifier } from '@mycash/shared';
import { Router } from 'express';
import type { Transaction } from 'sequelize';
import { z } from 'zod';

import { sequelize } from './db.js';
import { verifyGoogleIdToken } from './google.js';
import { RefreshToken, User } from './models.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.js';
import { issueSession, revokeSession, rotateSession } from './tokens.js';

const email = z.email('E-mail inválido').max(255).transform((s) => s.trim().toLowerCase());
const password = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(128);
const deviceName = z.string().trim().max(100).optional();

const language = z.enum(['pt', 'en', 'es']).optional();
const registerSchema = z.object({ name: z.string().trim().min(1).max(100), email, password, deviceName, language });
const googleSchema = z.object({ idToken: z.string().min(1), deviceName, language });
const loginSchema = z.object({ email, password: z.string().min(1).max(128), deviceName });
const refreshSchema = z.object({ refreshToken: z.string().min(1).max(200) });

async function createUser(
  data: { name: string; email: string; passwordHash: string | null; googleId: string | null },
  transaction: Transaction,
  language?: string,
): Promise<User> {
  const user = await User.create({ id: randomUUID(), ...data }, { transaction });
  await enqueueEvent(
    'user.registered',
    { userId: user.id, name: user.name, email: user.email, language, occurredAt: new Date().toISOString() },
    transaction,
  );
  return user;
}

export function authRouter(verifyAccessToken: AccessTokenVerifier): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const body = registerSchema.parse(req.body);
    if (await User.findOne({ where: { email: body.email } })) {
      throw new HttpError(409, 'Já existe uma conta com este e-mail', 'EMAIL_TAKEN');
    }
    const passwordHash = await hashPassword(body.password);
    const result = await sequelize.transaction(async (t) => {
      const user = await createUser({ name: body.name, email: body.email, passwordHash, googleId: null }, t, body.language);
      const session = await issueSession(user, body.deviceName ?? null, t);
      return { user: user.toPublic(), ...session };
    });
    res.status(201).json(result);
  });

  router.post('/login', async (req, res) => {
    const body = loginSchema.parse(req.body);
    const user = await User.findOne({ where: { email: body.email } });
    const ok = await verifyPassword(body.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.passwordHash || !ok) {
      throw new HttpError(401, 'E-mail ou senha incorretos', 'INVALID_CREDENTIALS');
    }
    const session = await issueSession(user, body.deviceName ?? null);
    res.json({ user: user.toPublic(), ...session });
  });

  router.post('/google', async (req, res) => {
    const body = googleSchema.parse(req.body);
    const profile = await verifyGoogleIdToken(body.idToken);

    const result = await sequelize.transaction(async (t) => {
      let user =
        (await User.findOne({ where: { googleId: profile.googleId }, transaction: t })) ??
        (await User.findOne({ where: { email: profile.email }, transaction: t }));
      let created = false;
      if (!user) {
        user = await createUser(
          { name: profile.name, email: profile.email, passwordHash: null, googleId: profile.googleId },
          t,
          body.language,
        );
        created = true;
      } else if (!user.googleId) {
        // Conta criada com e-mail e senha: vincula ao Google (e-mail verificado pelo Google).
        await user.update({ googleId: profile.googleId }, { transaction: t });
      }
      const session = await issueSession(user, body.deviceName ?? null, t);
      return { user: user.toPublic(), created, ...session };
    });
    res.status(result.created ? 201 : 200).json(result);
  });

  router.post('/refresh', async (req, res) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    const session = await rotateSession(refreshToken, (id) => User.findByPk(id));
    res.json(session);
  });

  router.post('/logout', async (req, res) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    await revokeSession(refreshToken);
    res.status(204).end();
  });

  router.get('/me', requireAuth(verifyAccessToken), async (_req, res) => {
    const user = await User.findByPk(getAuth(res).userId);
    if (!user) throw new HttpError(404, 'Conta não encontrada');
    res.json({ user: user.toPublic() });
  });

  /** Exclui a conta e, via evento, todos os dados financeiros (exigência da Google Play). */
  router.delete('/me', requireAuth(verifyAccessToken), async (_req, res) => {
    const { userId } = getAuth(res);
    await sequelize.transaction(async (t) => {
      const user = await User.findByPk(userId, { transaction: t });
      if (!user) throw new HttpError(404, 'Conta não encontrada');
      await RefreshToken.destroy({ where: { userId }, transaction: t });
      await user.destroy({ transaction: t });
      await enqueueEvent('user.deleted', { userId, occurredAt: new Date().toISOString() }, t);
    });
    res.status(204).end();
  });

  return router;
}
