import { z } from 'zod';

/** Campos comuns a todos os serviços. */
export const baseEnv = {
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
};

/** Conexão MySQL; cada serviço define o default do próprio schema/usuário. */
export const dbEnv = {
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
};

export const rabbitEnv = {
  RABBITMQ_URL: z.string().default('amqp://mycash:mycash@localhost:5672'),
};

/** Chave pública para validar access tokens (PEM ou caminho do arquivo). */
export const jwtPublicEnv = {
  JWT_PUBLIC_KEY: z.string().default('../../keys/jwt-public.pem'),
};

export function parseEnv<S extends z.ZodType>(schema: S): z.infer<S> {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Variáveis de ambiente inválidas:', z.flattenError(parsed.error).fieldErrors);
    process.exit(1);
  }
  return parsed.data;
}
