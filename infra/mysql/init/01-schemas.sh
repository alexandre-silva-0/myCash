#!/bin/sh
# Executado pelo container do MySQL só na primeira vez que o volume é criado.
# Um schema e um usuário por serviço: cada serviço só enxerga o próprio banco.
# Senhas vêm do ambiente (AUTH_DB_PASSWORD, FINANCE_DB_PASSWORD); sem elas, valores de desenvolvimento.

AUTH_PW="${AUTH_DB_PASSWORD:-auth_dev_pw}"
FINANCE_PW="${FINANCE_DB_PASSWORD:-finance_dev_pw}"

mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
CREATE DATABASE IF NOT EXISTS mycash_auth CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS mycash_finance CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'auth_svc'@'%' IDENTIFIED BY '${AUTH_PW}';
CREATE USER IF NOT EXISTS 'finance_svc'@'%' IDENTIFIED BY '${FINANCE_PW}';

GRANT ALL PRIVILEGES ON mycash_auth.* TO 'auth_svc'@'%';
GRANT ALL PRIVILEGES ON mycash_finance.* TO 'finance_svc'@'%';
FLUSH PRIVILEGES;
SQL
