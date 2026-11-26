// Gera o par de chaves RSA usado para assinar (auth) e validar (gateway, finance) os JWT.
// Uso: npm run keys   — não sobrescreve chaves existentes.
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'keys');
const privPath = join(dir, 'jwt-private.pem');
const pubPath = join(dir, 'jwt-public.pem');

if (existsSync(privPath) && existsSync(pubPath)) {
  console.log('Chaves já existem em keys/ — nada a fazer.');
  process.exit(0);
}

mkdirSync(dir, { recursive: true });
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
writeFileSync(privPath, privateKey, { mode: 0o600 });
writeFileSync(pubPath, publicKey);
console.log('Chaves geradas em keys/ (jwt-private.pem, jwt-public.pem).');
