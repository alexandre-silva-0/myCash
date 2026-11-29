#!/bin/sh
# Configura a cópia dos backups no Google Drive, criptografada (rclone crypt).
#
# O token do Google vem do seu computador (que tem navegador), pela entrada padrão:
#   rclone authorize drive "eyJzY29wZSI6ImRyaXZlLmZpbGUifQ"   (escopo drive.file)
# Passo a passo no deploy/README.md, seção "Cópia fora do servidor".
#
# Cria em ./rclone/rclone.conf (fora do git):
#   gdrive          Google Drive; o rclone só enxerga os arquivos que ele mesmo criou
#   mycash-offsite  crypt sobre gdrive:MyCash-backups, com senhas novas geradas aqui
set -eu
cd "$(dirname "$0")"

export RCLONE_CONFIG="$PWD/rclone/rclone.conf"
mkdir -p rclone
umask 077

if rclone listremotes 2>/dev/null | grep -qx 'mycash-offsite:'; then
  echo "O remoto mycash-offsite já existe em $RCLONE_CONFIG; nada a fazer."
  echo "Para refazer do zero: rm $RCLONE_CONFIG e rode de novo (o que já está no Drive fica ilegível sem as senhas antigas)."
  exit 1
fi

# Aceita a saída inteira do "rclone authorize": o token vem como JSON ({"access_token":...})
# ou, nas versões novas do rclone, como um bloco base64 de {"token":"<json escapado>"}.
input=$(tr -d '\r')
token=$(printf '%s\n' "$input" | grep -o '{.*access_token.*}' | head -n 1 || true)
if [ -z "$token" ]; then
  blob=$(printf '%s\n' "$input" | grep -E '^[A-Za-z0-9+/_=-]{40,}$' | head -n 1 || true)
  if [ -n "$blob" ]; then
    b=$(printf '%s' "$blob" | tr -d '=' | tr '_-' '/+')
    case $((${#b} % 4)) in 2) b="$b==" ;; 3) b="$b=" ;; esac
    token=$(printf '%s' "$b" | base64 -d 2>/dev/null | sed -n 's/^{"token":"\(.*\)"}$/\1/p' | sed 's/\\"/"/g' || true)
  fi
fi
case "$token" in
  *access_token*) ;;
  *) echo "Não recebi o token do Google na entrada padrão (veja o README)." >&2; exit 1 ;;
esac

# Escrito direto (é o que o "rclone config" gravaria): assim nenhuma pergunta interativa
# do assistente de configuração do Drive fica pendente.
cat >> "$RCLONE_CONFIG" <<EOF
[gdrive]
type = drive
scope = drive.file
token = $token

EOF
rclone mkdir gdrive:MyCash-backups

pass1=$(openssl rand -base64 32 | tr -d '\n')
pass2=$(openssl rand -base64 32 | tr -d '\n')
rclone config create mycash-offsite crypt remote=gdrive:MyCash-backups \
  filename_encryption=standard directory_name_encryption=true \
  password="$pass1" password2="$pass2" --obscure --non-interactive > /dev/null

# O container offsite roda com o mesmo usuário (OFFSITE_UID) e precisa ler e atualizar o token.
chmod 700 rclone
chmod 600 "$RCLONE_CONFIG"

# Teste de ida e volta.
probe="setup-test-$(date +%s).txt"
echo "MyCash offsite ok" | rclone rcat "mycash-offsite:$probe"
rclone cat "mycash-offsite:$probe" > /dev/null
rclone deletefile "mycash-offsite:$probe"

cat <<EOF

Pronto: os backups vão para a pasta MyCash-backups do seu Google Drive, criptografados.

================ GUARDE AGORA NUM GERENCIADOR DE SENHAS ================
Sem estas duas senhas, o backup do Drive NÃO pode ser restaurado
se este servidor for perdido. Elas não são mostradas de novo.

  password  : $pass1
  password2 : $pass2

  (remoto crypt sobre gdrive:MyCash-backups, filename_encryption=standard,
   directory_name_encryption=true)
========================================================================

Agora: docker compose up -d offsite   e   docker compose logs offsite
EOF
