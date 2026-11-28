# Stage 1: Build the production Vite bundle
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve with lightweight Nginx on port 6733 + weekly Sunday midnight set sync cron
FROM nginx:1.27-alpine

RUN apk add --no-cache nodejs

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
COPY scripts/sync-sets.mjs /app/scripts/sync-sets.mjs
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 6733

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:6733/health || exit 1

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
