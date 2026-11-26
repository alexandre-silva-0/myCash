import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

import { HttpError, createAccessTokenSigner, loadPem } from '@mycash/shared';
import type { Transaction } from 'sequelize';

import { sequelize } from './db.js';
import { env } from './env.js';
import { RefreshToken, type User } from './models.js';

const signAccessToken = await createAccessTokenSigner(loadPem(env.JWT_PRIVATE_KEY), env.ACCESS_TOKEN_TTL_SECONDS);

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/**
 * Refresh token opaco no formato `<id>.<segredo>`. No banco fica só o SHA-256 do segredo.
 */
export async function issueSession(user: User, deviceName: string | null, transaction?: Transaction): Promise<Session> {
  const id = randomUUID();
  const secret = randomBytes(32).toString('base64url');
  await RefreshToken.create(
    {
      id,
      userId: user.id,
      tokenHash: sha256(secret),
      deviceName,
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
      revokedAt: null,
      replacedBy: null,
    },
    { transaction },
  );
  return {
    accessToken: await signAccessToken({ userId: user.id, email: user.email }),
    refreshToken: `${id}.${secret}`,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  };
}

async function findValidToken(raw: string): Promise<RefreshToken> {
  const [id, secret] = raw.split('.');
  const invalid = new HttpError(401, 'Sessão expirada; faça login novamente', 'REFRESH_INVALID');
  if (!id || !secret) throw invalid;

  const token = await RefreshToken.findByPk(id);
  if (!token) throw invalid;

  const expected = Buffer.from(token.tokenHash, 'hex');
  const actual = Buffer.from(sha256(secret), 'hex');
  if (!timingSafeEqual(expected, actual)) throw invalid;

  if (token.revokedAt) {
    // Token já usado/revogado sendo reapresentado: possível roubo. Encerra todas as sessões do usuário.
    await RefreshToken.update({ revokedAt: new Date() }, { where: { userId: token.userId, revokedAt: null } });
    throw invalid;
  }
  if (token.expiresAt.getTime() < Date.now()) throw invalid;
  return token;
}

/** Troca o refresh token por um novo par (rotação). */
export async function rotateSession(raw: string, loadUser: (id: string) => Promise<User | null>): Promise<Session> {
  const current = await findValidToken(raw);
  const user = await loadUser(current.userId);
  if (!user) throw new HttpError(401, 'Sessão expirada; faça login novamente', 'REFRESH_INVALID');

  return sequelize.transaction(async (transaction) => {
    const session = await issueSession(user, current.deviceName, transaction);
    await current.update(
      { revokedAt: new Date(), replacedBy: session.refreshToken.split('.')[0] },
      { transaction },
    );
    return session;
  });
}

export async function revokeSession(raw: string): Promise<void> {
  const [id] = raw.split('.');
  if (!id) return;
  await RefreshToken.update({ revokedAt: new Date() }, { where: { id, revokedAt: null } });
}
