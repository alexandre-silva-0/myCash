# MyCash

App Android de finanças pessoais: receitas, gastos fixos recorrentes, gastos variáveis (com parcelamento), orçamentos, metas e relatórios. Funciona offline e sincroniza com o servidor.

Especificação completa: [docs/SPEC.md](docs/SPEC.md).

## Estrutura

- `backend/` — API Node.js + TypeScript + Express + Sequelize (MySQL)
- `mobile/` — App Expo (React Native + TypeScript)
- `docker-compose.yml` — MySQL para desenvolvimento

## Rodando em desenvolvimento

Pré-requisitos: Node.js 22+, Docker Desktop.

```powershell
# 1. Banco
docker compose up -d

# 2. API (http://localhost:3333/health)
cd backend
copy .env.example .env   # ajuste os segredos JWT
npm install
npm run dev

# 3. App
cd mobile
npm install
npx expo start
```

No celular, a API é acessada pelo IP do computador na rede local (ex.: `http://192.168.0.10:3333`).
