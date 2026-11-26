import { app } from './app.js';
import { env } from './config/env.js';
import { sequelize } from './db/sequelize.js';

async function main() {
  try {
    await sequelize.authenticate();
    console.log('MySQL conectado');
  } catch (err) {
    console.warn('MySQL indisponível no início; /health vai indicar o estado.', (err as Error).message);
  }

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`MyCash API rodando em http://localhost:${env.PORT}`);
  });
}

main();
