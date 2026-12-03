import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { API_URL } from '@/config';

import { APK_PATH } from './android-app';

/**
 * Atualização do app Android instalado pelo APK do site (fora da Play Store).
 *
 * Cada APK leva a data em que foi gerado (app.config.ts → extra.builtAt). Ao publicar um
 * APK, o deploy/update-apk.sh grava a data dele em /downloads/version.json; o app compara
 * com a sua e, se a do site for mais nova, baixa o APK e abre o instalador do Android.
 */

const VERSION_PATH = '/downloads/version.json';
const DISMISSED_KEY = 'mycash.update-dismissed';
/** Intervalo mínimo entre verificações automáticas (abrir o app, voltar para ele). */
const RECHECK_MS = 60 * 60 * 1000;

export interface AvailableUpdate {
  /** Data em que o APK novo foi gerado (ISO). */
  builtAt: string;
  sizeBytes: number | null;
}

export type UpdateStatus = 'idle' | 'checking' | 'upToDate' | 'available' | 'error';

interface State {
  status: UpdateStatus;
  update: AvailableUpdate | null;
  /** Data do aviso que a pessoa dispensou no Início (vale só para aquela versão). */
  dismissed: string | null;
}

/** Data em que este APK foi gerado; null na web e em desenvolvimento (nada a atualizar). */
export function installedBuild(): string | null {
  if (Platform.OS !== 'android' || __DEV__) return null;
  const builtAt: unknown = Constants.expoConfig?.extra?.builtAt;
  return typeof builtAt === 'string' ? builtAt : null;
}

let state: State = { status: 'idle', update: null, dismissed: null };
let lastCheck = 0;
let running: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Consulta o site. `force`: ignora o intervalo mínimo (botão "Procurar atualização"). */
export function checkForUpdate(force = false): Promise<void> {
  const mine = installedBuild();
  if (!mine) return Promise.resolve();
  if (running) return running;
  if (!force && Date.now() - lastCheck < RECHECK_MS) return Promise.resolve();

  running = (async () => {
    set({ status: 'checking' });
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 15000);
    try {
      if (state.dismissed === null) {
        set({ dismissed: (await SecureStore.getItemAsync(DISMISSED_KEY).catch(() => null)) ?? '' });
      }
      const res = await fetch(`${API_URL}${VERSION_PATH}?t=${Date.now()}`, { cache: 'no-store', signal: abort.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const info = (await res.json()) as { builtAt?: unknown; size?: unknown };
      const theirs = typeof info.builtAt === 'string' ? info.builtAt : null;
      lastCheck = Date.now();
      if (theirs && Date.parse(theirs) > Date.parse(mine)) {
        set({
          status: 'available',
          update: { builtAt: theirs, sizeBytes: typeof info.size === 'number' ? info.size : null },
        });
      } else {
        set({ status: 'upToDate', update: null });
        // Já atualizado: o APK baixado para a atualização não serve mais.
        try {
          const old = downloadedApk();
          if (old.exists) old.delete();
        } catch {
          // fica no cache; o Android limpa quando faltar espaço
        }
      }
    } catch {
      set({ status: 'error' });
    } finally {
      clearTimeout(timer);
      running = null;
    }
  })();
  return running;
}

/** Esconde o aviso do Início até sair uma versão mais nova que esta. */
export function dismissUpdate(update: AvailableUpdate) {
  set({ dismissed: update.builtAt });
  void SecureStore.setItemAsync(DISMISSED_KEY, update.builtAt).catch(() => {});
}

/**
 * Estado da atualização. Verifica ao montar e sempre que o app volta para a frente
 * (no máximo uma vez por hora, compartilhado entre as telas).
 */
export function useAppUpdate() {
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (!installedBuild()) return;
    void checkForUpdate();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void checkForUpdate();
    });
    return () => sub.remove();
  }, []);
  return current;
}

/**
 * Baixa o APK novo e abre o instalador do Android (que mostra "Atualizar").
 * Na primeira vez o Android pede para permitir que o MyCash instale apps.
 * `onProgress` recebe de 0 a 1, ou null se o tamanho não for conhecido.
 */
export async function installUpdate(
  update: AvailableUpdate,
  onProgress: (fraction: number | null) => void,
  signal?: AbortSignal,
): Promise<void> {
  const target = downloadedApk();
  // Já baixado (tentar de novo / abrir o instalador outra vez): não baixa os ~100 MB de novo.
  const ready = update.sizeBytes !== null && target.exists && target.size === update.sizeBytes;
  const file = ready
    ? target
    : await File.downloadFileAsync(`${API_URL}${APK_PATH}`, target, {
        idempotent: true,
        signal,
        onProgress: ({ bytesWritten, totalBytes }) => onProgress(totalBytes > 0 ? bytesWritten / totalBytes : null),
      });
  // Um APK de verdade tem dezenas de MB; algo pequeno é página de erro, não o app.
  if (file.size < 1024 * 1024) {
    file.delete();
    throw new Error('APK inválido');
  }
  const uri = await getContentUriAsync(file.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: uri,
    type: 'application/vnd.android.package-archive',
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION: o instalador lê o arquivo do app
  });
}

function downloadedApk() {
  return new File(Paths.cache, 'mycash-update.apk');
}

/** Plano B: baixa pelo navegador (a pessoa abre o arquivo baixado). */
export function apkUrl(): string {
  return `${API_URL}${APK_PATH}`;
}
