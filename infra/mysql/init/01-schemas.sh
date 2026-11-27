#!/bin/sh
# Cria os schemas e os usuários do MyCash e sincroniza as senhas com o ambiente.
# Um schema e um usuário por serviço: cada serviço só enxerga o próprio banco.
#
# Roda em dois lugares:
#  - pelo próprio container do MySQL, na primeira inicialização do volume (desenvolvimento);
#  - pelo serviço db-init do deploy, a cada "docker compose up" (com MYSQL_HOST=mysql),
#    para que trocar as senhas no .env também troque no banco.
#
# Senhas vêm do ambiente (AUTH_DB_PASSWORD, FINANCE_DB_PASSWORD); sem elas, valores de desenvolvimento.

AUTH_PW="${AUTH_DB_PASSWORD:-auth_dev_pw}"
FINANCE_PW="${FINANCE_DB_PASSWORD:-finance_dev_pw}"

if ! MYSQL_PWD="${MYSQL_ROOT_PASSWORD}" mysql -uroot ${MYSQL_HOST:+-h"$MYSQL_HOST"} <<SQL
CREATE DATABASE IF NOT EXISTS mycash_auth CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS mycash_finance CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'auth_svc'@'%' IDENTIFIED BY '${AUTH_PW}';
CREATE USER IF NOT EXISTS 'finance_svc'@'%' IDENTIFIED BY '${FINANCE_PW}';
ALTER USER 'auth_svc'@'%' IDENTIFIED BY '${AUTH_PW}';
ALTER USER 'finance_svc'@'%' IDENTIFIED BY '${FINANCE_PW}';

GRANT ALL PRIVILEGES ON mycash_auth.* TO 'auth_svc'@'%';
GRANT ALL PRIVILEGES ON mycash_finance.* TO 'finance_svc'@'%';
FLUSH PRIVILEGES;
SQL
then
  echo "ERRO: não foi possível configurar os usuários do MyCash no MySQL." >&2
  echo "Se for 'Access denied for user root': o volume do banco foi criado com outro" >&2
  echo "MYSQL_ROOT_PASSWORD. Volte a senha antiga no .env ou, se o banco ainda não tem" >&2
  echo "dados, apague o volume (docker compose down -v) e suba de novo." >&2
  exit 1
fi

echo "Schemas e usuários do MyCash conferidos."
