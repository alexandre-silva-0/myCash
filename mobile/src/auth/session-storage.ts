import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { User } from './types';

/**
 * Sessão persistida no aparelho: usuário (para abrir o app offline) e refresh token.
 * Android: armazenamento criptografado (Keystore). Web: localStorage, só para desenvolvimento.
 */
export interface StoredSession {
  user: User;
  refreshToken: string;
}

const KEY = 'mycash.session';

const storage = {
  get: (k: string) =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k),
  set: (k: string, v: string) =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v),
  del: (k: string) =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.removeItem(k)) : SecureStore.deleteItemAsync(k),
};

export async function loadSession(): Promise<StoredSession | null> {
  try {
    const raw = await storage.get(KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: StoredSession): Promise<void> {
  await storage.set(KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await storage.del(KEY);
}
