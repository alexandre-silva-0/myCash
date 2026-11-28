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
