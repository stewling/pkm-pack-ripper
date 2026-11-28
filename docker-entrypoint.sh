#!/bin/sh
set -e

# Register weekly Sunday 00:00 (midnight) booster set sync & local asset cache cron job
echo "0 0 * * 0 CATALOG_SYNC_PATH=/usr/share/nginx/html/catalog-sync.json ASSETS_CACHE_DIR=/usr/share/nginx/html/assets-cache node /app/scripts/sync-sets.mjs >> /proc/1/fd/1 2>&1" > /etc/crontabs/root

# Start BusyBox crond in the background
crond -b -l 2

# Run a non-blocking startup sync check so newly released sets & assets are cached right away
(CATALOG_SYNC_PATH=/usr/share/nginx/html/catalog-sync.json ASSETS_CACHE_DIR=/usr/share/nginx/html/assets-cache node /app/scripts/sync-sets.mjs || true) &

# Start Nginx in the foreground
exec nginx -g "daemon off;"
