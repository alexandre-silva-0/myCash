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

# Aceita a saída inteira do "rclone authorize" (com as linhas "Paste the following..."). O
# token vem como JSON ({"access_token":...}) ou, nas versões novas do rclone, num bloco base64
# de um JSON com "token" (e às vezes client_id/client_secret, que precisam ir junto: o refresh
# token só vale para o mesmo client). O Python lê o JSON e grava a seção [gdrive], que é o
# que o "rclone config" gravaria; assim nenhuma pergunta do assistente fica pendente.
section=$(tr -d '\r' | python3 -c '
import base64, json, re, sys

def candidates(line):
    if line.startswith("{"):
        yield line
    elif re.fullmatch(r"[A-Za-z0-9+/_=-]{40,}", line):
        b = line.rstrip("=") + "=" * (-len(line.rstrip("=")) % 4)
        for decode in (base64.urlsafe_b64decode, base64.b64decode):
            try:
                yield decode(b).decode()
                break
            except Exception:
                pass

data = None
for line in sys.stdin.read().splitlines():
    for c in candidates(line.strip()):
        try:
            d = json.loads(c)
        except Exception:
            continue
        if isinstance(d, dict):
            data = d
            break
    if data:
        break
if not data:
    sys.exit(1)
tok = data.get("token", data if "access_token" in data else None)
if isinstance(tok, dict):
    tok = json.dumps(tok, separators=(",", ":"))
if not tok or "access_token" not in tok:
    sys.exit(1)
print("[gdrive]")
print("type = drive")
print("scope = drive.file")
for k in ("client_id", "client_secret"):
    if data.get(k):
        print(k + " = " + str(data[k]))
print("token = " + tok)
') || { echo "Não recebi o token do Google na entrada padrão (veja o README)." >&2; exit 1; }
printf '%s\n\n' "$section" >> "$RCLONE_CONFIG"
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
