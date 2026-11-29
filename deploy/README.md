# Deploy no home server

Sobe todo o MyCash com Docker: site (versão web do app), gateway, auth, finance, MySQL, RabbitMQ e um backup diário do banco.

Requisitos no servidor: Docker com Compose v2, `git` e `openssl`.

## Primeira instalação

```sh
git clone https://github.com/alexandre-silva-0/myCash.git
cd myCash/deploy

# 1. Configuração
cp .env.example .env
nano .env      # preencha as senhas (openssl rand -hex 24 gera uma)

# 2. Chaves JWT (assinatura dos tokens de login)
mkdir -p keys
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out keys/jwt-private.pem
openssl pkey -in keys/jwt-private.pem -pubout -out keys/jwt-public.pem
chmod 644 keys/*.pem   # o container roda como usuário "node" e precisa ler

# 3. Subir
docker compose up -d --build
docker compose ps                     # todos devem ficar "healthy"
curl http://localhost:3333/health     # estado de cada serviço (no navegador, http://localhost:3333 abre o app)
```

A cada `up`, o serviço `db-init` cria os schemas e os usuários `auth_svc`/`finance_svc` e sincroniza as senhas deles com o `.env` (ele roda e termina: aparece como "exited (0)" no `docker compose ps`). As tabelas são criadas automaticamente (migrations) quando auth e finance iniciam.

### Senhas no `.env`

- `AUTH_DB_PASSWORD` e `FINANCE_DB_PASSWORD` podem ser trocadas quando quiser: rode `docker compose up -d` e o `db-init` atualiza o banco.
- `MYSQL_ROOT_PASSWORD` só vale na criação do volume do banco. Trocar depois faz o `db-init` falhar com "Access denied for user 'root'". Nesse caso, volte a senha antiga no `.env`. Se o banco ainda não tem dados (instalação nova), outra saída é apagar os volumes e subir de novo:

  ```sh
  docker compose down -v   # APAGA o banco e a fila
  docker compose up -d --build
  ```

> Guarde uma cópia de `deploy/.env` e `deploy/keys/` fora do servidor. Sem as chaves, todos os usuários precisam fazer login de novo; sem as senhas, não dá para acessar o banco.

## Atualizar

```sh
cd myCash
git pull
cd deploy
docker compose up -d --build
```

## Portas usadas no servidor

Por padrão, só o container `web` publica porta no servidor (`GATEWAY_PORT`, 3333): ele entrega o site e repassa a API (`/auth`, `/finance`, `/health`) ao gateway, que fica só na rede interna. MySQL e RabbitMQ ficam apenas na rede interna do Docker, então não conflitam com outros bancos ou RabbitMQs que já rodem na máquina.

Se a 3333 já estiver em uso, troque `GATEWAY_PORT` no `.env`. Para ver quem ocupa uma porta:

```sh
sudo ss -ltnp | grep 3333
docker ps --format '{{.Names}}\t{{.Ports}}' | grep 3333
```

## Acessar o MySQL/RabbitMQ de fora dos containers

Para abrir o painel do RabbitMQ ou desenvolver no Ghost usando o banco do servidor, suba com o arquivo extra `docker-compose.expose.yml`:

```sh
docker compose -f docker-compose.yml -f docker-compose.expose.yml up -d
```

- Portas e endereços vêm do `.env` (`MYSQL_PORT`, `RABBITMQ_PORT`, `RABBITMQ_ADMIN_PORT`, `MYSQL_BIND`, `RABBITMQ_BIND`). Troque as portas se já estiverem em uso.
- Para acessar do Ghost: `MYSQL_BIND=0.0.0.0` e `RABBITMQ_BIND=0.0.0.0`. No Ghost, em `services/auth/.env` e `services/finance/.env`, aponte `DB_HOST` e o host do `RABBITMQ_URL` para o IP do servidor e use as senhas do `.env` do servidor.
- Não deixe essas portas abertas para a internet: só na rede local.

Para voltar ao normal, rode `docker compose up -d` sem o arquivo extra.

## Acesso de fora de casa (Cloudflare Tunnel)

Em `https://mycash.<seu-domínio>` ficam o site (versão web do app) e a API, que o app Android usa. O container `web` (nginx) entrega as telas e repassa `/auth`, `/finance` e `/health` para o gateway. O container `cloudflared` cria um túnel de saída até a Cloudflare, então não é preciso abrir porta no roteador nem ter IP fixo, e o HTTPS fica por conta da Cloudflare.

Requisito: o domínio precisa estar na sua conta Cloudflare (DNS gerenciado por ela).

### 1. Criar o túnel no painel

1. Em [one.dash.cloudflare.com](https://one.dash.cloudflare.com), abra **Networks → Tunnels** (em algumas contas: **Networks → Connectors → Cloudflare Tunnels**) e clique em **Create a tunnel**.
2. Tipo **Cloudflared**, nome `mycash`.
3. Na tela de instalação, escolha **Docker** e copie só o token: o texto longo depois de `--token` no comando mostrado. Não precisa rodar o comando.
4. Em **Public hostname** (ou **Published application routes**), adicione:
   - Subdomain: `mycash`
   - Domain: o seu domínio
   - Service: tipo `HTTP`, URL `web:80`
5. Salve. A Cloudflare cria sozinha o registro DNS `mycash.<seu-domínio>`.

> **Já tem um `cloudflared` rodando no servidor** (instalado no sistema ou em outro container, servindo outros sites do domínio)? Não precisa criar outro túnel nem usar o container deste compose. Adicione a rota `mycash` no túnel que já existe com Service `HTTP` e URL `localhost:3333` (a porta publicada pelo container `web`; se esse `cloudflared` estiver num container fora da rede do host, use o IP do servidor na rede local, ex.: `192.168.1.10:3333`). Pule a etapa 2.
>
> `web:80` só funciona com o `cloudflared` deste compose, que está na mesma rede Docker. Com outro `cloudflared`, `web:80` dá **502 Bad Gateway**.

### 2. Ativar no servidor (container cloudflared deste compose)

No `deploy/.env`:

```sh
COMPOSE_PROFILES=tunnel
CLOUDFLARE_TUNNEL_TOKEN=<token copiado>
```

Depois:

```sh
docker compose up -d
docker compose logs cloudflared              # deve mostrar "Registered tunnel connection"
curl https://mycash.<seu-domínio>/health     # de qualquer lugar; no navegador, a mesma URL abre o app
```

No painel, o túnel deve aparecer como **Healthy**.

### 3. App

- **Navegador:** abra `https://mycash.<seu-domínio>`. A versão web é gerada a partir do código em `mobile/` a cada `docker compose up -d --build`.
- **Android:** na build do app, use `EXPO_PUBLIC_API_URL=https://mycash.<seu-domínio>` (em `mobile/.env`).

A versão web guarda os dados no navegador (banco local, funciona offline) e por isso só roda em HTTPS ou em `localhost`. Pelo IP da rede local (`http://192.168.x.x`) ela não abre: use o endereço do túnel.

### Cuidados

- **Não proteja esse hostname com Cloudflare Access** e não ative **Bot Fight Mode** ou **Under Attack Mode** nele. O app chama a API direto, sem navegador, e não consegue passar por login nem por desafio. A proteção fica no próprio gateway (login com token e limite de requisições por IP).
- O limite de tentativas de login conta por IP real do cliente: o nginx do serviço `web` repassa o `CF-Connecting-IP` da Cloudflare e o gateway confia nele com `TRUST_PROXY=1` (o padrão). Não use `TRUST_PROXY=0` no `.env`: com ele, todos os usuários contariam como um só IP.
- Para aceitar acesso **só** pelo túnel, use `GATEWAY_BIND=127.0.0.1` no `.env`. A porta 3333 deixa de responder na rede local (com o `cloudflared` instalado no próprio servidor, `localhost:3333` continua funcionando).
- Para desligar o túnel: `COMPOSE_PROFILES=` no `.env`, depois `docker compose up -d --remove-orphans`.

## App Android no site

O site oferece o APK do app em `/downloads/mycash.apk`: no celular Android aparece um botão para baixar (aviso no Início, Ajustes e tela de login); no computador, um QR code para abrir no celular. Sem o arquivo, a opção fica escondida.

O APK fica em `deploy/downloads/mycash.apk` (fora do Git, montado no container `web`). Para colocar ou atualizar, gere um APK com o perfil `preview` do EAS (ver `docs/PLAY-STORE.md`) e passe o link dele:

```bash
sh update-apk.sh https://expo.dev/artifacts/eas/XXXX.apk
```

Não precisa reiniciar nada. Na primeira vez depois de atualizar este repositório, rode `docker compose up -d --build` para o container `web` montar a pasta.

## Backups

O serviço `backup` gera `deploy/backups/mycash_auth_<data>.sql.gz` e `mycash_finance_<data>.sql.gz` uma vez por dia, mantendo `BACKUP_KEEP_DAYS` dias. Para restaurar:

```sh
gunzip -c backups/mycash_finance_2026-11-27_0300.sql.gz | docker compose exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" mycash_finance'
```

### Cópia fora do servidor (Google Drive, criptografada)

O serviço `offsite` copia os backups para a pasta `MyCash-backups` do Google Drive a cada 6 horas, criptografados com rclone crypt: no Drive, nomes e conteúdo ficam ilegíveis. As cópias ficam lá `OFFSITE_KEEP_DAYS` dias (padrão 90). Apagar um backup do servidor não apaga a cópia do Drive. Enquanto não for configurado, o serviço só avisa no log.

**Configurar (uma vez).** É preciso um computador com navegador e o rclone (`winget install Rclone.Rclone` no Windows). No PowerShell desse computador:

```powershell
$t = rclone authorize drive "eyJzY29wZSI6ImRyaXZlLmZpbGUifQ=="
($t | Select-String '^{').Line | ssh <usuario>@<servidor> "sh ~/projects/myCash/deploy/setup-offsite.sh"
```

1. O navegador abre: entre na conta Google e autorize o rclone. O escopo é `drive.file`, então o rclone só enxerga os arquivos que ele mesmo criou, e não o resto do seu Drive.
2. O `setup-offsite.sh` cria `deploy/rclone/rclone.conf` (fora do git), gera as duas senhas da criptografia, faz um teste de ida e volta e **mostra as senhas uma única vez**. Guarde-as num gerenciador de senhas: sem elas, o backup do Drive não restaura se o servidor for perdido.
3. No servidor: `docker compose up -d offsite` e `docker compose logs offsite`. Deve aparecer `cópia ok`.

**Restaurar do Drive com o servidor funcionando:**

```sh
RCLONE_CONFIG=rclone/rclone.conf rclone lsf mycash-offsite:                       # lista as cópias
RCLONE_CONFIG=rclone/rclone.conf rclone copy mycash-offsite: restore/ --include 'mycash_finance_2026-11-28_*'
```

Depois restaure o arquivo de `restore/` com o comando `gunzip ... | docker compose exec -T mysql ...` acima.

**Restaurar se o servidor foi perdido:** em qualquer máquina com rclone, crie o remoto do Drive com `rclone config` (tipo `drive`, escopo `drive.file`, entrando na mesma conta Google), depois recrie o crypt com as senhas guardadas:

```sh
rclone config create mycash-offsite crypt remote=gdrive:MyCash-backups   filename_encryption=standard directory_name_encryption=true   password='<password>' password2='<password2>' --obscure
rclone copy mycash-offsite: restore/
```

## Comandos úteis

```sh
docker compose logs -f auth finance gateway   # logs
docker compose restart finance                # reiniciar um serviço
docker compose down                           # parar (os dados ficam nos volumes)
```

Painel do RabbitMQ: http://localhost:15672 no servidor, só com `docker-compose.expose.yml` (ver acima).
