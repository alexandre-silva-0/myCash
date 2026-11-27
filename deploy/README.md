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

As tabelas são criadas automaticamente (migrations) quando auth e finance iniciam.

> Guarde uma cópia de `deploy/.env` e `deploy/keys/` fora do servidor. Sem as chaves, todos os usuários precisam fazer login de novo; sem as senhas, não dá para acessar o banco.

## Atualizar

```sh
cd myCash
git pull
cd deploy
docker compose up -d --build
```

## Só o banco (desenvolvimento)

Para desenvolver no Ghost usando o MySQL e o RabbitMQ do servidor:

1. No `.env` do servidor: `MYSQL_BIND=0.0.0.0` e `RABBITMQ_BIND=0.0.0.0`.
2. `docker compose up -d mysql rabbitmq`
3. No Ghost, em `services/auth/.env` e `services/finance/.env`, aponte `DB_HOST` e o host do `RABBITMQ_URL` para o IP do servidor e use as senhas do `.env` do servidor.

Não deixe essas portas abertas para a internet: só na rede local.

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

Painel do RabbitMQ (só no servidor): http://localhost:15672
