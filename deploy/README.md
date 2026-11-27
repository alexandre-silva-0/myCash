# Deploy no home server

Sobe todo o backend do MyCash com Docker: gateway, auth, finance, MySQL, RabbitMQ e um backup diário do banco.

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
curl http://localhost:3333/health     # estado de cada serviço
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

Por padrão, só o gateway publica porta no servidor (`GATEWAY_PORT`, 3333). MySQL e RabbitMQ ficam apenas na rede interna do Docker, então não conflitam com outros bancos ou RabbitMQs que já rodem na máquina.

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

## Acesso de fora de casa

O app precisa alcançar o gateway (porta 3333) por HTTPS. Opções:

- **Cloudflare Tunnel** (não abre porta no roteador): `cloudflared` apontando para `http://localhost:3333`.
- **Proxy reverso** (Caddy/Nginx) com domínio próprio e certificado Let's Encrypt, encaminhando para `localhost:3333`.

Com qualquer um dos dois, defina `TRUST_PROXY=1` no `.env`.

## Backups

O serviço `backup` gera `deploy/backups/mycash_auth_<data>.sql.gz` e `mycash_finance_<data>.sql.gz` uma vez por dia, mantendo `BACKUP_KEEP_DAYS` dias. Para restaurar:

```sh
gunzip -c backups/mycash_finance_2026-11-27_0300.sql.gz | docker compose exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" mycash_finance'
```

Copie a pasta `backups/` para outro disco ou para a nuvem periodicamente.

## Comandos úteis

```sh
docker compose logs -f auth finance gateway   # logs
docker compose restart finance                # reiniciar um serviço
docker compose down                           # parar (os dados ficam nos volumes)
```

Painel do RabbitMQ: http://localhost:15672 no servidor, só com `docker-compose.expose.yml` (ver acima).
