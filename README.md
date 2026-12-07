# MyCash

App de finanças pessoais para Android e web. Funciona offline e sincroniza com o servidor quando há internet.

Especificação completa e arquitetura: [docs/SPEC.md](docs/SPEC.md).

## Funções

- Receitas e despesas, com parcelamento de compras e marcação de pago/pendente
- Gastos e receitas fixos do mês, lançados automaticamente todo mês
- Categorias personalizáveis, com sugestão de ícone e cor pelo nome (português, inglês e espanhol)
- Receita por horas trabalhadas: valor da hora e dia de fechamento do mês (para quem fecha, por exemplo, no dia 5)
- Início com saldo previsto e realizado do mês, contas a pagar e a receber, maiores categorias e últimos lançamentos
- Relatórios com a evolução mês a mês e os gastos por categoria
- Funciona sem internet: banco local no aparelho, sincronizado com o servidor
- Português, inglês e espanhol; tema claro e escuro; moeda configurável
- Tutorial interativo no primeiro acesso
- App Android distribuído como APK pelo próprio site, com atualização direto pelo app

## Stack

- **App:** React Native + Expo (TypeScript, Expo Router, React Native Paper), Android e web com o mesmo código; SQLite local (expo-sqlite)
- **Backend:** Node.js + TypeScript em microsserviços (Express, Sequelize, Zod), JWT com refresh token, RabbitMQ entre os serviços
- **Banco:** MySQL 8
- **Infra:** Docker Compose em servidor próprio, nginx servindo a versão web e a API, Cloudflare Tunnel, backup do banco para o Google Drive (rclone), APK gerado com EAS Build

## Estrutura

- `services/gateway` — ponto de entrada da API (porta 3333): roteamento, CORS, rate limit
- `services/auth` — usuários e autenticação (porta 3001, schema `mycash_auth`)
- `services/finance` — dados financeiros e sincronização (porta 3002, schema `mycash_finance`)
- `packages/shared` — código comum aos serviços (env, logger, HTTP, MySQL, RabbitMQ)
- `mobile/` — app Expo (Android e web)
- `docker-compose.yml` — MySQL e RabbitMQ para desenvolvimento
- `deploy/` — docker-compose do servidor (backend, versão web, backup e APK). Instruções em [deploy/README.md](deploy/README.md)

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
npx expo start   # "w" abre a versão web
```

Cada serviço lê o próprio `services/<nome>/.env` (modelo em `.env.example`); sem ele, usa os valores padrão de desenvolvimento.

No celular, o app acessa o gateway pelo IP do computador na rede local: copie `mobile/.env.example` para `mobile/.env` e ajuste `EXPO_PUBLIC_API_URL` (ex.: `http://192.168.1.4:3333`). O Firewall do Windows precisa permitir conexões do Node.js na rede privada.

## App Android (APK)

O app não está na Play Store: o APK é gerado com EAS e oferecido no próprio site, em `/downloads/mycash.apk`.

```powershell
# Gera o APK (perfil "preview" do mobile/eas.json)
cd mobile
npx eas-cli@latest build --platform android --profile preview
```

No servidor, na pasta `deploy`, `sh update-apk.sh <link-do-apk>` baixa o APK e grava `downloads/version.json` com a data em que ele foi gerado. O app instalado compara essa data com a sua e, se houver versão nova, avisa no Início e em Ajustes, baixa o APK e abre o instalador do Android.

Para publicar na Google Play no futuro: [docs/PLAY-STORE.md](docs/PLAY-STORE.md).
