import type { Server } from 'node:http';

import type { Logger } from './logger.js';

/** Fecha servidor e conexões ao receber SIGINT/SIGTERM (Ctrl+C, docker stop). */
export function handleShutdown(server: Server, log: Logger, cleanups: Array<() => Promise<unknown>>): void {
  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    log.info(`${signal} recebido; encerrando...`);
    server.close();
    await Promise.allSettled(cleanups.map((fn) => fn()));
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
