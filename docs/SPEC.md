# MyCash — Especificação

App Android de finanças pessoais. Cada usuário tem a própria conta, os dados ficam no servidor e o app funciona offline, sincronizando quando houver internet.

Idioma: português (pt-BR). Moeda: somente Real (R$). Fuso: America/Sao_Paulo.

## Stack

| Camada | Tecnologia |
|---|---|
| App | React Native com **Expo** (TypeScript), Expo Router, React Native Paper (Material 3) |
| Banco local (offline) | expo-sqlite |
| Backend | Node.js + **TypeScript** + **Express** |
| ORM | **Sequelize** (migrations em TS via Umzug) |
| Banco | **MySQL 8** |
| Validação | Zod (backend e app) |
| Auth | JWT (access token 15 min + refresh token 30 dias, rotativo), bcrypt, Google Sign-In |
| Dev | MySQL em Docker (docker compose), API local com `tsx watch` |
| Produção | API + MySQL em Docker no home server, atrás de HTTPS |

Sem testes automatizados por enquanto.

## Estrutura do repositório

```
myCash/
├── backend/            API Express + Sequelize
├── mobile/             App Expo
├── docs/SPEC.md
├── docker-compose.yml          MySQL para desenvolvimento
└── docker-compose.prod.yml     API + MySQL para o home server (fase final)
```

Repositório: https://github.com/alexandre-silva-0/myCash.git

## Funcionalidades

### 1. Contas de usuário
- Cadastro e login com e-mail e senha.
- Login com Google (o app obtém o ID token; a API valida com `google-auth-library` e cria/vincula a conta pelo e-mail).
- Refresh token por dispositivo; logout revoga o token daquele dispositivo.
- Os dados ficam no servidor: o usuário instala em outro aparelho, faz login e tudo aparece.
- **Excluir conta** dentro do app (exigência da Google Play), apagando todos os dados.

### 2. Categorias
- Categorias padrão criadas no cadastro (Moradia, Alimentação, Transporte, Saúde, Lazer, Educação, Assinaturas, Outros; Salário, Freelance, Outros para receitas).
- Usuário cria, edita, arquiva categorias, com cor e ícone.

### 3. Receitas
- Receita avulsa ou recorrente mensal (ex.: salário todo dia 5).

### 4. Gastos fixos (recorrentes)
- Usuário cadastra uma regra: nome, categoria, valor, dia do vencimento, mês de início e (opcional) mês de fim.
- O lançamento do mês é **gerado automaticamente** ao abrir o mês. Pode ser editado só naquele mês (ex.: conta de luz com valor diferente) e marcado como pago.
- Para não duplicar entre aparelhos, o lançamento gerado tem chave única `(recurring_id, competence_month)`.

### 5. Gastos variáveis
- Inseridos manualmente: nome, categoria, valor, data.
- Opção **parcelado**: informa a quantidade de parcelas. O app cria N lançamentos, um por mês, com valor total ÷ N (centavos de diferença vão na 1ª parcela), marcados "3/10" etc. Editar ou excluir oferece "só esta parcela" ou "esta e as próximas".
- Não há contas bancárias, carteiras, cartões nem importação automática de banco.

### 6. Orçamentos e metas
- Limite mensal por categoria, com aviso em 80% e ao estourar (notificação local).
- Metas de economia: nome, valor alvo, prazo, aportes registrados manualmente.

### 7. Relatórios
- Resumo do mês: receitas, gastos fixos, gastos variáveis, saldo.
- Gastos por categoria (pizza/rosca).
- Evolução mês a mês (barras: receitas × despesas, últimos 12 meses).
- Saldo previsto do mês: receitas previstas − (fixos + parcelas já comprometidas + variáveis lançados).
- Parcelas futuras comprometidas por mês.

### 8. Exportar e importar
- Exportar lançamentos de um período em **CSV** e relatório do mês em **PDF** (expo-print + expo-sharing).
- Importar lançamentos de um **CSV** (modelo fornecido pelo app), com pré-visualização antes de confirmar.

### 9. Aparência
- Tema claro e escuro (segue o sistema, com opção manual nas configurações).
- Paleta: primária verde-esmeralda `#0E9F6E`, receitas verde `#16A34A`, despesas vermelho `#DC2626`, alerta âmbar `#F59E0B`. Fundo escuro `#0F1514`, claro `#F7FAF9`.
- Valores formatados `R$ 1.234,56`; datas `dd/mm/aaaa`.

## Modelo de dados (MySQL)

Valores monetários sempre em **centavos (INT)**. IDs das entidades sincronizáveis são **UUID gerados no app**, para que registros criados offline já tenham ID definitivo.

Toda tabela sincronizável tem: `id CHAR(36)`, `user_id`, `created_at`, `updated_at` (data da alteração no aparelho, usada no conflito), `server_updated_at DATETIME(3)` (data em que o servidor gravou, usada no pull), `deleted_at` (exclusão lógica).

- **users**: id, name, email (único), password_hash (nulo se só Google), google_id (nulo), created_at, updated_at
- **refresh_tokens**: id, user_id, token_hash, device_name, expires_at, revoked_at
- **categories**: name, type (`income`/`expense`), color, icon, archived
- **recurring_rules**: type (`income`/`expense`), description, amount_cents, category_id, day_of_month, start_month (`YYYY-MM`), end_month (nulo), active
- **transactions**: type (`income`/`expense`), kind (`fixed`/`variable`/`income`), description, amount_cents, category_id, date, competence_month (`YYYY-MM`), paid, notes, recurring_id (nulo), installment_group_id (nulo), installment_number, installment_total. Índice único `(user_id, recurring_id, competence_month)`.
- **budgets**: category_id, amount_cents, month (nulo = vale para todos os meses; preenchido = só aquele mês)
- **goals**: name, target_cents, deadline, color
- **goal_contributions**: goal_id, amount_cents, date

## Offline e sincronização

- O app sempre lê e grava no SQLite local; a interface nunca espera a rede.
- Cada alteração local marca o registro como pendente (`dirty = 1`).
- Sincroniza ao abrir o app, ao voltar a conexão (NetInfo), após alterações (com debounce) e no "puxar para atualizar".
- **Push** `POST /sync/push`: envia os registros pendentes. O servidor aplica *last-write-wins* comparando `updated_at`; grava `server_updated_at = NOW(3)`.
- **Pull** `GET /sync/pull?since=<cursor>`: retorna tudo do usuário com `server_updated_at > cursor`, incluindo excluídos, e o novo cursor.
- Ordem: push e depois pull. O cursor fica salvo no aparelho; no primeiro login em um aparelho novo, `since=0` baixa tudo.
- Lançamentos de gastos fixos gerados em dois aparelhos ao mesmo tempo: o servidor detecta a chave `(recurring_id, competence_month)` repetida e mantém um só; o outro aparelho recebe o registro certo no pull.

## API (resumo)

```
POST   /auth/register        POST /auth/login        POST /auth/google
POST   /auth/refresh         POST /auth/logout       GET  /me     DELETE /me
POST   /sync/push            GET  /sync/pull?since=
GET    /health
```

Todas as rotas, exceto `/auth/*` e `/health`, exigem `Authorization: Bearer <access token>`. CRUD é feito no app e chega ao servidor pela sincronização; relatórios são calculados no app a partir do banco local.

## Ambientes

- **Desenvolvimento (Ghost):** `docker compose up -d` sobe o MySQL; `npm run dev` no `backend`; `npx expo start` no `mobile`. O celular acessa a API pelo IP da rede local.
- **Produção (home server):** `docker-compose.prod.yml` com API + MySQL, volume persistente, backup diário do banco. Para o app funcionar fora de casa a API precisa de um endereço público com HTTPS (ex.: domínio próprio + proxy reverso, ou Cloudflare Tunnel).

### Observações sobre Android
- Login com Google usa `@react-native-google-signin/google-signin`, que **não roda no Expo Go**: o app passa a usar *development build* (EAS Build na nuvem, ou Android Studio instalado no Ghost para build local).
- Publicação na Play Store: build `.aab` via EAS, política de privacidade publicada em uma URL, opção de exclusão de conta no app.

## Etapas

1. **Base** — repositório, docker compose do MySQL, API com `/health`, app Expo com tema claro/escuro e navegação.
2. **Autenticação** — cadastro, login, refresh, logout, excluir conta; telas de login/cadastro; Google Sign-In.
3. **Banco local e sincronização** — SQLite, migrations locais, push/pull, indicador de sincronização.
4. **Categorias, receitas e gastos** — CRUD, recorrência mensal, parcelamento.
5. **Painel do mês e relatórios** — resumo, gráficos, saldo previsto.
6. **Orçamentos e metas** — limites, alertas, metas e aportes.
7. **Exportar/importar** — CSV e PDF.
8. **Produção** — Dockerfile da API, compose de produção, HTTPS, build para a Play Store.
