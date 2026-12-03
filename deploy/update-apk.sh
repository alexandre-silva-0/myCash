#!/bin/sh
# Atualiza o APK oferecido no site (https://mycash.<seu-domínio>/downloads/mycash.apk).
#
# Uso, na pasta deploy:
#   sh update-apk.sh https://expo.dev/artifacts/eas/XXXX.apk
#
# O link é o do APK gerado pelo EAS (perfil "preview"): aparece no fim do
# `eas build` e na página do build no expo.dev. Não precisa reiniciar nada:
# o container do site lê a pasta downloads/ direto.
set -eu

if [ $# -ne 1 ]; then
  echo "Uso: sh update-apk.sh <link-do-apk>" >&2
  exit 1
fi

cd "$(dirname "$0")"
mkdir -p downloads
tmp="downloads/.mycash.apk.tmp"

echo "Baixando o APK..."
curl -fL --retry 3 -o "$tmp" "$1"

# Um APK é um arquivo ZIP: confere a assinatura "PK" antes de substituir o atual.
if [ "$(head -c 2 "$tmp")" != "PK" ]; then
  rm -f "$tmp"
  echo "O arquivo baixado não é um APK. Confira o link." >&2
  exit 1
fi

chmod 644 "$tmp"
mv "$tmp" downloads/mycash.apk
echo "Pronto: downloads/mycash.apk ($(du -h downloads/mycash.apk | cut -f1))."

# version.json: data em que o APK foi gerado (lida do assets/app.config de dentro dele).
# O app instalado compara com a sua para oferecer a atualização. Gravado depois do APK,
# para nunca anunciar uma versão que ainda não está no lugar.
if command -v python3 > /dev/null; then
  python3 - downloads/mycash.apk > downloads/.version.json.tmp <<'PY'
import datetime, json, os, sys, zipfile

apk = sys.argv[1]
try:
    config = json.loads(zipfile.ZipFile(apk).read("assets/app.config"))
except Exception:
    config = {}
print(json.dumps({
    "builtAt": (config.get("extra") or {}).get("builtAt"),
    "size": os.path.getsize(apk),
    "publishedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
}))
PY
  chmod 644 downloads/.version.json.tmp
  mv downloads/.version.json.tmp downloads/version.json
  echo "Versão: $(cat downloads/version.json)"
else
  echo "Aviso: sem python3, o version.json não foi atualizado (o app não vai avisar da versão nova)." >&2
fi
