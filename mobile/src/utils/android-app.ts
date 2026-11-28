import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * APK do app Android servido pelo próprio site (pasta deploy/downloads no servidor).
 * Só faz sentido na versão web: no app instalado nada disso aparece.
 */
export const APK_PATH = '/downloads/mycash.apk';

export interface ApkInfo {
  /** Endereço completo (para o QR code e para abrir no celular). */
  url: string;
  /** Tamanho em MB, se o servidor informou. */
  sizeMb: number | null;
  /** Data da última atualização do arquivo no servidor, se informada. */
  updatedAt: Date | null;
}

export function isAndroidBrowser(): boolean {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
}

let cached: Promise<ApkInfo | null> | null = null;

/** Pergunta ao servidor se o APK existe (uma vez por carregamento da página). */
function fetchApkInfo(): Promise<ApkInfo | null> {
  cached ??= fetch(APK_PATH, { method: 'HEAD', cache: 'no-store' })
    .then((res) => {
      const type = res.headers.get('content-type') ?? '';
      // Sem o arquivo, o servidor de desenvolvimento devolve a página do app (HTML) com 200.
      if (!res.ok || type.includes('text/html')) return null;
      const length = Number(res.headers.get('content-length'));
      const modified = res.headers.get('last-modified');
      return {
        url: `${window.location.origin}${APK_PATH}`,
        sizeMb: length > 0 ? Math.round(length / 1024 / 1024) : null,
        updatedAt: modified ? new Date(modified) : null,
      };
    })
    .catch(() => null);
  return cached;
}

/** Informações do APK, ou null enquanto carrega, se não houver APK ou fora da web. */
export function useAndroidApk(): ApkInfo | null {
  const [info, setInfo] = useState<ApkInfo | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let alive = true;
    void fetchApkInfo().then((i) => {
      if (alive) setInfo(i);
    });
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

/** Começa o download do APK (no celular Android, o navegador baixa o arquivo). */
export function downloadApk(info: ApkInfo) {
  window.location.href = info.url;
}
