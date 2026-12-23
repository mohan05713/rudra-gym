#!/usr/bin/env bash
set -euo pipefail

# Daily encrypted PostgreSQL backup script for Rudra Gym
# Schedule with cron: 0 2 * * * /var/www/rudra-gym/deployment/backup-db.sh
BACKUP_DIR="/var/backups/rudra-gym"
TIMESTAMP="$(date +%Y-%m-%d_%H-%M-%S)"
mkdir -p "$BACKUP_DIR"

# Prisma DATABASE_URL may carry ?schema=public which pg_dump rejects; strip query string
PG_URL="${DATABASE_URL%%\?*}"
umask 077
pg_dump "$PG_URL" | gzip > "$BACKUP_DIR/rudra_gym_${TIMESTAMP}.sql.gz"
chmod 600 "$BACKUP_DIR/rudra_gym_${TIMESTAMP}.sql.gz"

# Optional: upload encrypted copy to private S3 bucket
if [[ -n "${AWS_BACKUP_BUCKET:-}" ]]; then
  aws s3 cp "$BACKUP_DIR/rudra_gym_${TIMESTAMP}.sql.gz" "s3://${AWS_BACKUP_BUCKET}/postgres/rudra_gym_${TIMESTAMP}.sql.gz" --sse AES256
fi

# Retain last 14 days locally
find "$BACKUP_DIR" -name "rudra_gym_*.sql.gz" -mtime +14 -delete
echo "Backup completed: rudra_gym_${TIMESTAMP}.sql.gz"
