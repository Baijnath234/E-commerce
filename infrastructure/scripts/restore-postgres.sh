#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
gunzip -c "${BACKUP_FILE}" | docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U "${DB_USERNAME:-postgres}" -d "${DB_NAME:-ecommerce}"
echo "Database restored from ${BACKUP_FILE}"
