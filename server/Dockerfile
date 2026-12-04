FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-client \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --include=dev

COPY prisma ./prisma
RUN cd server && npx prisma generate --schema=../prisma/schema.prisma

COPY server ./server
RUN chmod +x server/scripts/docker-entrypoint.sh

ENV NODE_ENV=production
WORKDIR /app/server
EXPOSE 5000

ENTRYPOINT ["./scripts/docker-entrypoint.sh"]
