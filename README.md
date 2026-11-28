# MyCash

App Android de finanças pessoais: receitas, gastos fixos recorrentes, gastos variáveis (com parcelamento), orçamentos, metas e relatórios. Funciona offline e sincroniza com o servidor.

Especificação completa e arquitetura: [docs/SPEC.md](docs/SPEC.md).

## Estrutura

- `services/gateway` — ponto de entrada da API (porta 3333): roteamento, CORS, rate limit
- `services/auth` — usuários e autenticação (porta 3001, schema `mycash_auth`)
- `services/finance` — dados financeiros e sincronização (porta 3002, schema `mycash_finance`)
- `packages/shared` — código comum aos serviços (env, logger, HTTP, MySQL, RabbitMQ)
- `mobile/` — App Expo (React Native + TypeScript)
- `docker-compose.yml` — MySQL e RabbitMQ para desenvolvimento
- `deploy/` — docker-compose do home server (backend completo + backup). Instruções em [deploy/README.md](deploy/README.md)

## Rodando em desenvolvimento

Pré-requisitos: Node.js 22+, Docker Desktop.

```powershell
# 1. Infra (MySQL + RabbitMQ)
docker compose up -d

# 2. Serviços (na raiz do repositório)
npm install
npm run keys   # só na primeira vez: gera o par de chaves JWT em keys/
npm run dev
# http://localhost:3333/health mostra o estado de todos os serviços
# Painel do RabbitMQ: http://localhost:15672 (mycash / mycash)

# 3. App
cd mobile
npm install
npx expo start
```

Cada serviço lê o próprio `services/<nome>/.env` (modelo em `.env.example`); sem ele, usa os valores padrão de desenvolvimento.

No celular, o app acessa o gateway pelo IP do computador na rede local: copie `mobile/.env.example` para `mobile/.env` e ajuste `EXPO_PUBLIC_API_URL` (ex.: `http://192.168.1.4:3333`). O Firewall do Windows precisa permitir conexões do Node.js na rede privada.

## Publicar na Google Play

Passo a passo em [docs/PLAY-STORE.md](docs/PLAY-STORE.md): build com EAS (`mobile/eas.json`), pacote `br.com.oasisserver.mycash`, envio e exigências da loja.
