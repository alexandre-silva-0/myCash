// Empacota um serviço (e o @mycash/shared) num único dist/server.mjs com esbuild.
// Dependências do npm ficam externas (instaladas no node_modules da imagem).
// Uso: node scripts/build-service.mjs <auth|finance|gateway>
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const service = process.argv[2];
if (!['auth', 'finance', 'gateway'].includes(service ?? '')) {
  console.error('Uso: node scripts/build-service.mjs <auth|finance|gateway>');
  process.exit(1);
}

const deps = (path) => Object.keys(JSON.parse(readFileSync(join(root, path), 'utf8')).dependencies ?? {});
const external = [...new Set([...deps(`services/${service}/package.json`), ...deps('packages/shared/package.json')])].filter(
  (d) => d !== '@mycash/shared',
);

await build({
  entryPoints: [join(root, 'services', service, 'src', 'server.ts')],
  outfile: join(root, 'services', service, 'dist', 'server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  external,
  logLevel: 'info',
});
