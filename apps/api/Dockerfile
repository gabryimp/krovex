FROM node:20-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl \
 && corepack enable \
 && corepack prepare pnpm@9.15.0 --activate

# Copy workspace manifests so pnpm resolves the monorepo cleanly
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/api/package.json apps/api/tsconfig.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY apps/desktop/package.json ./apps/desktop/
COPY apps/bot/package.json ./apps/bot/
COPY apps/api/prisma ./apps/api/prisma

RUN pnpm install --no-frozen-lockfile --filter @krovex/shared --filter @krovex/api

COPY packages/shared/src ./packages/shared/src
COPY apps/api/src ./apps/api/src

RUN pnpm --filter @krovex/shared build \
 && pnpm --filter @krovex/api prisma:generate \
 && pnpm --filter @krovex/api build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0

RUN apk add --no-cache openssl

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/dist ./apps/api/dist

EXPOSE 4000

CMD ["sh", "-c", "if [ -n \"$DATABASE_URL\" ]; then ./apps/api/node_modules/.bin/prisma db push --schema=apps/api/prisma/schema.prisma --accept-data-loss; fi && node apps/api/dist/index.js"]
