import NetInfo from '@react-native-community/netinfo';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { ApiError } from '@/api/client';
import { getMeta, hasDb, setMeta } from '@/db/database';
import { onDataChanged } from '@/db/events';

import { countPending, runSync, type AuthRequest } from './engine';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  /** Alterações locais ainda não enviadas. */
  pending: number;
  /** Registros recusados pelo servidor (dados inválidos). */
  rejected: number;
  error: string | null;
}

const INITIAL: SyncState = { status: 'idle', lastSyncedAt: null, pending: 0, rejected: 0, error: null };
const PERIODIC_MS = 5 * 60_000;
const AFTER_EDIT_DELAY_MS = 1500;
const LAST_SYNC_KEY = 'sync.lastSyncedAt';

let state = INITIAL;
const listeners = new Set<() => void>();

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export const syncStore = {
  getState: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useSyncState(): SyncState {
  return useSyncExternalStore(syncStore.subscribe, syncStore.getState);
}

let request: AuthRequest | null = null;
let running: Promise<void> | null = null;
let rerun = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let cleanups: (() => void)[] = [];

/** `request` vira null no logout, inclusive durante uma sincronização em andamento. */
const isActive = () => request !== null;

async function refreshPending() {
  if (!hasDb()) return;
  try {
    setState(await countPending());
  } catch {
    // banco fechado durante logout
  }
}

/** Agenda uma sincronização (com atraso para agrupar várias edições seguidas). */
export function requestSync(delayMs = 0): void {
  if (!request) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, delayMs);
}

/** Sincroniza agora. Se já houver uma em andamento, roda de novo quando ela terminar. */
export function syncNow(): Promise<void> {
  if (!request || !hasDb()) return Promise.resolve();
  if (running) {
    rerun = true;
    return running;
  }
  const req = request;
  running = (async () => {
    setState({ status: 'syncing', error: null });
    try {
      await runSync(req);
      const now = new Date().toISOString();
      await setMeta(LAST_SYNC_KEY, now);
      setState({ status: 'idle', lastSyncedAt: now });
    } catch (err) {
      if (!isActive()) return; // parou (logout) no meio
      if (err instanceof ApiError && err.isNetwork) setState({ status: 'offline' });
      else setState({ status: 'error', error: err instanceof Error ? err.message : 'Falha na sincronização' });
    } finally {
      await refreshPending();
      running = null;
      if (rerun && isActive()) {
        rerun = false;
        requestSync(0);
      }
    }
  })();
  return running;
}

/** Liga a sincronização automática para o usuário logado (banco local já aberto). */
export async function startSync(authRequest: AuthRequest): Promise<void> {
  await stopSync();
  request = authRequest;
  setState({ ...INITIAL, lastSyncedAt: await getMeta(LAST_SYNC_KEY) });
  await refreshPending();

  let wasOffline = false;
  const netUnsub = NetInfo.addEventListener((s) => {
    const online = s.isConnected !== false && s.isInternetReachable !== false;
    if (online && wasOffline) requestSync(0);
    wasOffline = !online;
    if (!online) setState({ status: 'offline' });
  });
  const appStateSub = AppState.addEventListener('change', (s) => {
    if (s === 'active') requestSync(0);
  });
  const dataUnsub = onDataChanged((_tables, source) => {
    if (source !== 'local') return;
    void refreshPending();
    requestSync(AFTER_EDIT_DELAY_MS);
  });
  const interval = setInterval(() => {
    if (AppState.currentState === 'active') requestSync(0);
  }, PERIODIC_MS);

  cleanups = [netUnsub, () => appStateSub.remove(), dataUnsub, () => clearInterval(interval)];
  requestSync(0);
}

/** Desliga a sincronização (logout) e espera a que estiver em andamento terminar. */
export async function stopSync(): Promise<void> {
  request = null;
  if (timer) clearTimeout(timer);
  timer = null;
  for (const fn of cleanups) fn();
  cleanups = [];
  await running?.catch(() => {});
  setState(INITIAL);
}
