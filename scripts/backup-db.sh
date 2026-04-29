#!/usr/bin/env bash
set -euo pipefail

: "${SUPABASE_DB_CONNECTION_STRING?SUPABASE_DB_CONNECTION_STRING is required}"
: "${SUPABASE_URL?SUPABASE_URL is required}"
: "${SUPABASE_SECRET_KEY?SUPABASE_SECRET_KEY is required}"
: "${BACKUP_BUCKET:=backups}"

timestamp=$(date -u +"%Y-%m-%dT%H-%M-%SZ")
filename="futuristeeth-backup-${timestamp}.sql.gz"

tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT
outfile="$tmpdir/$filename"

pg_dump "$SUPABASE_DB_CONNECTION_STRING" --format=plain --no-owner --no-privileges | gzip > "$outfile"

curl -sS --fail \
  -H "Authorization: Bearer $SUPABASE_SECRET_KEY" \
  -H "apikey: $SUPABASE_SECRET_KEY" \
  -H "Content-Type: application/gzip" \
  -H "x-upsert: true" \
  --data-binary @"$outfile" \
  "$SUPABASE_URL/storage/v1/object/$BACKUP_BUCKET/$filename"

echo "Uploaded $filename"
