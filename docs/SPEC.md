# MyCash — Especificação

App Android de finanças pessoais. Cada usuário tem a própria conta, os dados ficam no servidor e o app funciona offline, sincronizando quando houver internet.

Idioma: português (pt-BR). Moeda: somente Real (R$). Fuso: America/Sao_Paulo.

## Stack

| Camada | Tecnologia |
|---|---|
| App | React Native com **Expo** (TypeScript), Expo Router, React Native Paper (Material 3) |
| Banco local (offline) | expo-sqlite |
| Backend | **Microserviços** em Node.js + **TypeScript** + **Express** |
| ORM | **Sequelize** (migrations em TS via Umzug), um conjunto de models por serviço |
| Banco | **MySQL 8**, um schema por serviço (`mycash_auth`, `mycash_finance`) |
| Mensageria | **RabbitMQ** (eventos entre serviços) |
| Validação | Zod (backend e app) |
| Auth | JWT **RS256** (access token 15 min + refresh token 30 dias, rotativo), senhas com scrypt (nativo do Node), Google Sign-In |
| Dev | MySQL e RabbitMQ em Docker; serviços locais com `tsx watch` (npm workspaces) |
| Produção | Todos os serviços em Docker no home server, atrás de HTTPS |

Sem testes automatizados por enquanto.

## Arquitetura de microserviços

```
            App (Android)
                 │ HTTPS
                 ▼
        ┌─────────────────┐
        │  gateway :3333  │  roteamento, CORS, rate limit, valida JWT
        └───────┬─────────┘
       /auth/*  │  /finance/*
        ┌───────┴────────┐
        ▼                ▼
┌──────────────┐  ┌────────────────┐
│ auth  :3001  │  │ finance :3002  │
│ usuários,    │  │ categorias,    │
│ tokens,      │  │ lançamentos,   │
│ Google       │  │ recorrências,  │
└──────┬───────┘  │ orçamentos,    │
       │          │ metas, sync    │
       │          └───────┬────────┘
       ▼                  ▼
  mycash_auth      mycash_finance      (MySQL — cada serviço só acessa o próprio schema)
       │                  ▲
       └── RabbitMQ ──────┘   eventos: user.registered, user.deleted
```

- **gateway** — único ponto de entrada público. Encaminha `/auth/*` para o auth e `/finance/*` para o finance. Rejeita cedo requisições sem token válido nas rotas protegidas e aplica rate limit.
- **auth** — cadastro, login (e-mail/senha e Google), refresh, logout, exclusão de conta. Único serviço com a **chave privada** que assina os JWT. Publica `user.registered` e `user.deleted`.
- **finance** — todos os dados financeiros e a sincronização. Valida o JWT com a **chave pública** (não depende do auth para cada requisição). Consome `user.registered` (cria categorias padrão) e `user.deleted` (apaga os dados do usuário).
- **Comunicação:** app → gateway → serviço por HTTP; serviço ↔ serviço só por eventos no RabbitMQ (exchange `mycash.events`, tipo topic, filas duráveis). Se o finance estiver fora do ar, os eventos esperam na fila.
- **Outbox:** o serviço que publica grava o evento na tabela `outbox_events` na mesma transação da mudança (ex.: criar o usuário). Um relay publica os pendentes a cada 2 s, com confirmação do RabbitMQ. Se o RabbitMQ estiver fora do ar, nada se perde: o evento sai quando ele voltar. Os consumidores são idempotentes (a mesma mensagem pode chegar duas vezes) e mensagens que falham vão para `<fila>.dlq`.
- **Banco por serviço:** um único servidor MySQL com schemas e usuários separados; nenhum serviço lê tabela de outro. O `user_id` no finance é só uma referência (sem foreign key entre schemas).

## Estrutura do repositório

```
myCash/
├── packages/
│   └── shared/         código comum: env, logger, erros, JWT, cliente RabbitMQ, tipos de eventos
├── services/
│   ├── gateway/
│   ├── auth/
│   └── finance/
├── mobile/             App Expo
├── infra/mysql/init/   script que cria os schemas e usuários de cada serviço
├── docs/SPEC.md
├── Dockerfile                  imagem de um serviço (--build-arg SERVICE=auth|finance|gateway)
├── deploy/                     docker-compose do home server + README de instalação
└── docker-compose.yml          MySQL + RabbitMQ para desenvolvimento
```

O backend é um monorepo com **npm workspaces**: `npm run dev` na raiz sobe os três serviços juntos.

Repositório: https://github.com/alexandre-silva-0/myCash.git

## Funcionalidades

### 1. Contas de usuário
- Cadastro e login com e-mail e senha.
- Login com Google (o app obtém o ID token; a API valida com `google-auth-library` e cria/vincula a conta pelo e-mail).
- Refresh token por dispositivo; logout revoga o token daquele dispositivo.
- Os dados ficam no servidor: o usuário instala em outro aparelho, faz login e tudo aparece.
- **Excluir conta** dentro do app (exigência da Google Play), apagando todos os dados.

**Detalhes da sessão**
- Access token JWT RS256 de 15 min; refresh token opaco (`<id>.<segredo>`, só o hash SHA-256 fica no banco) de 30 dias, **rotativo**: cada uso gera um novo. Reapresentar um refresh token já usado revoga todas as sessões do usuário (indício de roubo).
- O app guarda o refresh token e os dados do usuário no armazenamento criptografado do Android (expo-secure-store). Ao abrir, entra direto com a sessão salva (funciona offline) e renova o token em segundo plano; só desloga se o servidor recusar a sessão.
- O gateway limita login/cadastro/refresh a 20 requisições por minuto por IP.
- Login com Google: o endpoint `/auth/google` já existe; falta criar as credenciais OAuth no Google Cloud e a *development build* do app (ver Observações sobre Android).

### 2. Categorias
- Categorias padrão criadas no cadastro (Moradia, Alimentação, Transporte, Saúde, Lazer, Educação, Assinaturas, Outros; Salário, Freelance, Outros para receitas).
- Usuário cria, edita, arquiva categorias, com cor e ícone.

### 3. Receitas
- Receita avulsa ou recorrente mensal (ex.: salário todo dia 5).
- **Por hora**: informa as horas trabalhadas (`12h30`, `12:30` ou `12,5`) e o valor = horas × valor da hora (o dos Ajustes, ou outro só naquele lançamento). O lançamento guarda os minutos e o valor da hora; a lista mostra "12h30 × R$ 50".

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
- Tema claro e escuro: segue o sistema, ou Claro/Escuro escolhido em Ajustes › Aparência (guardado no aparelho).
- Paleta (`mobile/src/theme/index.ts`), estilo "papel e tinta" com cobalto: fundo claro papel quente `#F4F1EA` com cartões brancos e texto cor de tinta `#1B1A17`; escuro em grafite `#0E0F11` / `#17181B`. Primária cobalto `#2346D8` (escuro `#93A8FF`). Receitas verde `#0B7A50` (escuro `#47D79A`), despesas vermelho-tijolo `#BF2F28` (escuro `#FF8A7E`), pendências âmbar `#A35C00` (escuro `#F2B24A`). Cartão de saldo em tinta `#17171A` no claro e em cobalto `#1F3AB8` no escuro. Textos com contraste AA (4,5:1) conferido; valores em dinheiro com algarismos de largura fixa. Gráficos: receitas `#0D9488`, despesas `#E11D48`, fixos `#3B5BDB`, parcelas `#EA580C` (validados para daltonismo).
- Valores e datas no formato do idioma e da moeda escolhidos (ver Preferências).

### 10. Preferências da conta (Ajustes › Preferências)
Guardadas na conta e sincronizadas entre aparelhos e o site (tabela `user_preferences`, um registro por usuário).
- **Moeda**: uma por conta (BRL, USD, EUR, GBP, ARS, MXN, CLP, COP, PEN, PYG, UYU, JPY, CHF). Sem conversão: os valores já lançados aparecem na moeda nova (o app avisa). Valores continuam em "centavos" (×100); moedas sem centavos (JPY, PYG, CLP, COP) aceitam e mostram só inteiros.
- **Idioma**: português, inglês e espanhol (`mobile/src/i18n`, um dicionário por idioma, tipado pelo português). No primeiro acesso usa o idioma do aparelho (PT/EN/ES; senão português). Datas e números seguem o idioma (`28/11/2026` ou `11/28/2026`). As categorias padrão são criadas no idioma de quem cria a conta (o app envia `language` no cadastro e `lang` na sincronização).
- **Valor da hora**: usado na receita "Por hora".
- **Salário**: valor líquido e dia do pagamento. Cria/atualiza a receita fixa "Salário" (do mês atual em diante); se já houver uma receita fixa com esse nome, oferece usar a mesma. Remover encerra a receita fixa a partir do mês atual.

## Modelo de dados (MySQL)

Valores monetários sempre em **centavos (INT)**. IDs das entidades sincronizáveis são **UUID gerados no app**, para que registros criados offline já tenham ID definitivo.

### Schema `mycash_auth` (serviço auth)

- **users**: id, name, email (único), password_hash (nulo se só Google), google_id (nulo), created_at, updated_at
- **refresh_tokens**: id, user_id, token_hash, device_name, expires_at, revoked_at

### Schema `mycash_finance` (serviço finance)

Toda tabela sincronizável tem: `id CHAR(36)`, `user_id`, `created_at`, `updated_at` (data da alteração no aparelho, usada no conflito), `deleted_at` (exclusão lógica), `server_version BIGINT` (versão atribuída pelo servidor, usada no pull) e `server_updated_at` (informativo).

- **user_sync_state**: user_id, version (contador de versões do usuário)
- **deleted_users**: user_id, deleted_at (contas excluídas; o finance recusa requisições delas)

- **categories**: name, type (`income`/`expense`), color, icon, archived
- **recurring_rules**: type (`income`/`expense`), description, amount_cents, category_id, day_of_month, start_month (`YYYY-MM`), end_month (nulo), active
- **transactions**: type (`income`/`expense`), kind (`fixed`/`variable`/`income`), description, amount_cents, category_id, date, competence_month (`YYYY-MM`), paid, notes, recurring_id (nulo), installment_group_id (nulo), installment_number, installment_total. Índice único `(user_id, recurring_id, competence_month)`.
- **budgets**: category_id, amount_cents, month (nulo = vale para todos os meses; preenchido = só aquele mês)
- **goals**: name, target_cents, deadline, color
- **goal_contributions**: goal_id, amount_cents, date
- **user_preferences**: currency (`BRL`...), language (`pt`/`en`/`es`, nulo = idioma do aparelho), hourly_rate_cents, salary_cents, salary_day, salary_rule_id. Id derivado do usuário (UUID v5), para dois aparelhos gravarem o mesmo registro.
- Em **transactions**, receitas por hora preenchem também worked_minutes e hourly_rate_cents.

## Offline e sincronização

- O app sempre lê e grava no SQLite local (um arquivo por usuário, apagado ao sair da conta); a interface nunca espera a rede.
- Cada alteração local marca o registro como pendente (`dirty = 1`).
- Sincroniza ao abrir o app, ao voltar para o app, ao voltar a conexão (NetInfo), 1,5 s após alterações, a cada 5 min e no botão "Sincronizar agora". O ícone de nuvem no cabeçalho mostra o estado (sincronizado, pendente, sem conexão, erro).
- **Versões:** cada gravação no servidor recebe a próxima versão do contador do usuário (`user_sync_state`, com `SELECT ... FOR UPDATE`). Como as escritas do mesmo usuário são serializadas, uma versão nunca é confirmada depois de uma maior — garantia que um timestamp do servidor não dá.
- **Push** `POST /finance/sync/push`: envia até 1000 registros pendentes. *Last-write-wins* por `updated_at`. Respostas por registro: aceito (com a versão), `stale` (o servidor tem algo mais novo; devolve a versão do servidor), `duplicate` (lançamento recorrente já existe com outro id; devolve o existente), `invalid` ou `forbidden` (o app marca `dirty = 2` e não reenvia).
- **Pull** `GET /finance/sync/pull?since=<versão>&limit=500`: tudo com versão maior que `since`, incluindo excluídos, paginado (`hasMore`). Um registro local pendente e mais recente não é sobrescrito.
- Ordem: push e depois pull. No primeiro login em um aparelho novo, `since=0` baixa tudo.
- As categorias padrão são criadas pelo evento `user.registered` ou na primeira sincronização, o que vier antes (sem duplicar).
- Lançamentos de gastos fixos usam id determinístico (derivado da regra e do mês), então dois aparelhos geram o mesmo id. Como proteção extra, o servidor tem índice único `(user_id, recurring_id, competence_month)` e responde `duplicate`.
- Ao sair da conta com alterações pendentes, o app avisa que elas serão perdidas.

## API (resumo, como o app enxerga pelo gateway)

```
GET    /health                              estado do gateway e dos serviços

auth (públicas, exceto /auth/me):
POST   /auth/register        POST /auth/login        POST /auth/google
POST   /auth/refresh         POST /auth/logout
GET    /auth/me              DELETE /auth/me

finance (exigem token):
POST   /finance/sync/push    GET  /finance/sync/pull?since=
```

Rotas protegidas exigem `Authorization: Bearer <access token>`. CRUD é feito no app e chega ao servidor pela sincronização; relatórios são calculados no app a partir do banco local.

## Ambientes

- **Desenvolvimento (Ghost):** `docker compose up -d` sobe MySQL e RabbitMQ; `npm run dev` na raiz sobe gateway, auth e finance; `npx expo start` no `mobile`. O celular acessa o gateway pelo IP da rede local (porta 3333).
- **Produção (home server):** [`deploy/docker-compose.yml`](../deploy/docker-compose.yml) com gateway, auth, finance, MySQL, RabbitMQ e backup diário; só o gateway exposto. Passo a passo em [`deploy/README.md`](../deploy/README.md). Também permite subir só MySQL + RabbitMQ no servidor para desenvolver no Ghost. Acesso de fora de casa por Cloudflare Tunnel: o serviço `cloudflared` (perfil `tunnel`) publica em `https://mycash.<domínio>`, sem abrir porta no roteador, o serviço `web`: nginx com a versão web do app (`expo export`, imagem em `mobile/Dockerfile`) que repassa `/auth`, `/finance` e `/health` ao gateway. Site e API ficam no mesmo endereço.

### Observações sobre Android
- Login com Google usa `@react-native-google-signin/google-signin`, que **não roda no Expo Go**: o app passa a usar *development build* (EAS Build na nuvem, ou Android Studio instalado no Ghost para build local).
- Publicação na Play Store: build `.aab` via EAS, política de privacidade publicada em uma URL, opção de exclusão de conta no app.

## Etapas

1. **Base** — monorepo com gateway, auth e finance respondendo `/health`, MySQL e RabbitMQ no docker compose, app Expo com tema claro/escuro e navegação.
2. **Autenticação** — serviço auth (cadastro, login, refresh, logout, excluir conta, eventos), validação de JWT no gateway e no finance; telas de login/cadastro; Google Sign-In.
3. **Banco local e sincronização** — SQLite, migrations locais, push/pull, indicador de sincronização.
4. **Categorias, receitas e gastos** — CRUD de categorias (arquivar quando em uso), receitas avulsas e mensais, gastos à vista, parcelados ("só esta" ou "esta e as próximas") e fixos gerados ao abrir o mês (id UUID v5 de regra + mês; gerado com data de alteração antiga para qualquer edição real vencer), lista do mês, tela inicial com saldo previsto, pendências e gastos por categoria.
5. **Painel do mês e relatórios** — resumo do mês (receitas, despesas, a pagar/receber, saldo previsto), gastos por categoria (barra segmentada + lista), últimos 12 meses (colunas receitas × despesas) e o já comprometido nos próximos 6 meses (fixos + parcelas, com a sobra prevista). Cores dos gráficos validadas para daltonismo (`theme.finance.chart`). Lançar ficou mais rápido: valor em destaque, sugestões de descrição pelo histórico (preenchem categoria e valor), categorias mais usadas primeiro, criar categoria sem sair do lançamento (ícone sugerido pelo nome) e "Adicionar e lançar outro".
6. **Orçamentos e metas** — limites, alertas, metas e aportes.
7. **Exportar/importar** — CSV e PDF.
8. **Produção** — Dockerfile por serviço, compose de produção, HTTPS, build para a Play Store.
