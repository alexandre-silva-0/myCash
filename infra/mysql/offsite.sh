#!/bin/sh
# Cópia dos backups (/backups) para fora do servidor com rclone. Roda como container separado
# (serviço "offsite" em deploy/docker-compose.yml). O remoto padrão é "mycash-offsite:", um
# remoto crypt sobre o Google Drive criado por deploy/setup-offsite.sh: no Drive os arquivos
# ficam criptografados. Sem o remoto configurado, só avisa no log e espera.

REMOTE="${OFFSITE_REMOTE:-mycash-offsite:}"
KEEP_DAYS="${OFFSITE_KEEP_DAYS:-90}"
INTERVAL="${OFFSITE_INTERVAL_SECONDS:-21600}"
RETRY="${OFFSITE_RETRY_SECONDS:-600}"

log() { echo "$(date -Iseconds) $*"; }

while true; do
  if ! rclone listremotes 2>/dev/null | grep -qx "${REMOTE%%:*}:"; then
    log "remoto ${REMOTE%%:*} não configurado (rode deploy/setup-offsite.sh); nova checagem em ${RETRY}s"
    sleep "$RETRY"
    continue
  fi

  # copy (não sync): apagar um backup local não apaga a cópia de fora.
  if rclone copy /backups "$REMOTE" --include 'mycash_*.sql.gz' --log-level NOTICE; then
    # Lá fora guarda mais tempo que no servidor (BACKUP_KEEP_DAYS).
    rclone delete "$REMOTE" --include 'mycash_*.sql.gz' --min-age "${KEEP_DAYS}d" --log-level NOTICE
    log "cópia ok: $(rclone lsf "$REMOTE" --include 'mycash_*.sql.gz' | wc -l) arquivos em ${REMOTE}"
    sleep "$INTERVAL"
  else
    log "ERRO na cópia para ${REMOTE}; nova tentativa em ${RETRY}s" >&2
    sleep "$RETRY"
  fi
done
