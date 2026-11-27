#!/bin/sh
# Backup diário dos schemas do MyCash em /backups (gzip), mantendo os últimos BACKUP_KEEP_DAYS dias.
# Roda como container separado (ver deploy/docker-compose.yml). A senha vem de MYSQL_PWD.

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
INTERVAL="${BACKUP_INTERVAL_SECONDS:-86400}"
RETRY="${BACKUP_RETRY_SECONDS:-300}"

log() { echo "$(date -Iseconds) $*"; }

wait_for_mysql() {
  until mysqladmin ping -h mysql -uroot --silent > /dev/null 2>&1; do
    sleep 5
  done
}

while true; do
  wait_for_mysql
  ts=$(date +%Y-%m-%d_%H%M)
  ok=1
  for db in mycash_auth mycash_finance; do
    out="/backups/${db}_${ts}.sql"
    if mysqldump -h mysql -uroot --single-transaction --routines --triggers --no-tablespaces "$db" > "$out.tmp"; then
      gzip -f "$out.tmp" && mv "$out.tmp.gz" "$out.gz"
      log "backup ok: $out.gz"
    else
      rm -f "$out.tmp"
      log "ERRO no backup de $db" >&2
      ok=0
    fi
  done
  find /backups -name 'mycash_*.sql.gz' -mtime +"$KEEP_DAYS" -delete
  if [ "$ok" = 1 ]; then sleep "$INTERVAL"; else log "nova tentativa em ${RETRY}s"; sleep "$RETRY"; fi
done
