import { readFileSync } from 'node:fs';

import type { RequestHandler, Response } from 'express';
import { SignJWT, importPKCS8, importSPKI, jwtVerify } from 'jose';

const ISSUER = 'mycash-auth';
const AUDIENCE = 'mycash';
const ALG = 'RS256';

export interface AccessTokenClaims {
  userId: string;
  email: string;
}

/** Aceita o PEM direto (variável de ambiente) ou o caminho de um arquivo .pem. */
export function loadPem(valueOrPath: string): string {
  const v = valueOrPath.trim();
  if (v.startsWith('-----BEGIN')) return v.replace(/\\n/g, '\n');
  return readFileSync(v, 'utf8');
}

/** Só o serviço auth usa: assina access tokens com a chave privada. */
export async function createAccessTokenSigner(privateKeyPem: string, ttlSeconds: number) {
  const key = await importPKCS8(privateKeyPem, ALG);
  return (claims: AccessTokenClaims) =>
    new SignJWT({ email: claims.email })
      .setProtectedHeader({ alg: ALG })
      .setSubject(claims.userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${ttlSeconds}s`)
      .sign(key);
}

export type AccessTokenVerifier = (token: string) => Promise<AccessTokenClaims>;

/** Gateway e demais serviços: validam com a chave pública. */
export async function createAccessTokenVerifier(publicKeyPem: string): Promise<AccessTokenVerifier> {
  const key = await importSPKI(publicKeyPem, ALG);
  return async (token) => {
    const { payload } = await jwtVerify(token, key, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: [ALG],
    });
    if (!payload.sub || typeof payload.email !== 'string') throw new Error('Token sem claims esperadas');
    return { userId: payload.sub, email: payload.email };
  };
}

/** Exige `Authorization: Bearer <token>` válido; disponibiliza os dados em `res.locals.auth`. */
export function requireAuth(verify: AccessTokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      res.status(401).json({ error: 'Autenticação necessária', code: 'TOKEN_MISSING' });
      return;
    }
    try {
      res.locals.auth = await verify(token);
      next();
    } catch {
      res.status(401).json({ error: 'Sessão expirada ou inválida', code: 'TOKEN_INVALID' });
    }
  };
}

export function getAuth(res: Response): AccessTokenClaims {
  const auth = res.locals.auth as AccessTokenClaims | undefined;
  if (!auth) throw new Error('requireAuth não foi aplicado nesta rota');
  return auth;
}
