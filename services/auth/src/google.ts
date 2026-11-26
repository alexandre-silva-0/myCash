import { HttpError } from '@mycash/shared';
import { OAuth2Client } from 'google-auth-library';

import { env } from './env.js';

const client = new OAuth2Client();

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
}

/** Valida o ID token emitido pelo Google Sign-In no app. */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  if (env.GOOGLE_CLIENT_IDS.length === 0) {
    throw new HttpError(503, 'Login com Google ainda não configurado no servidor');
  }
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_IDS });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'Token do Google inválido');
  }
  if (!payload?.sub || !payload.email || !payload.email_verified) {
    throw new HttpError(401, 'Conta Google sem e-mail verificado');
  }
  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name ?? payload.email.split('@')[0]!,
  };
}
