export interface Logger {
  info(message: string, ...extra: unknown[]): void;
  warn(message: string, ...extra: unknown[]): void;
  error(message: string | Error, ...extra: unknown[]): void;
}

export function createLogger(service: string): Logger {
  const prefix = (level: string) => `${new Date().toISOString()} [${service}] ${level}`;
  return {
    info: (message, ...extra) => console.log(prefix('INFO '), message, ...extra),
    warn: (message, ...extra) => console.warn(prefix('WARN '), message, ...extra),
    error: (message, ...extra) => console.error(prefix('ERROR'), message, ...extra),
  };
}
