#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL backup script for Munsi.
# Usage: DATABASE_URL="postgresql://..." ./backend/scripts/backup_db.sh

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Error: DATABASE_URL environment variable is required." >&2
  exit 1
fi

OUT_FILE="${BACKUP_DIR}/munsi_${TIMESTAMP}.sql.gz"
pg_dump "$DATABASE_URL" | gzip > "$OUT_FILE"
echo "Created backup: $OUT_FILE"

find "$BACKUP_DIR" -name "munsi_*.sql.gz" -type f -mtime "+${RETENTION_DAYS}" -delete
