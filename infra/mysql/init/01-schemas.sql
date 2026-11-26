-- Executado só na primeira vez que o volume do MySQL é criado.
-- Um schema e um usuário por serviço: cada serviço só enxerga o próprio banco.
-- Senhas de DESENVOLVIMENTO; em produção use outras, via variáveis de ambiente.

CREATE DATABASE IF NOT EXISTS mycash_auth CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS mycash_finance CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'auth_svc'@'%' IDENTIFIED BY 'auth_dev_pw';
CREATE USER IF NOT EXISTS 'finance_svc'@'%' IDENTIFIED BY 'finance_dev_pw';

GRANT ALL PRIVILEGES ON mycash_auth.* TO 'auth_svc'@'%';
GRANT ALL PRIVILEGES ON mycash_finance.* TO 'finance_svc'@'%';

FLUSH PRIVILEGES;
