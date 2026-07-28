# ============================================================
# Stage 1: Build TypeScript
# ============================================================
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@latest --activate
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Copy workspace root files for pnpm workspace resolution
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json .npmrc ./

# Copy shared package (workspace dependency of server)
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY packages/shared/src ./packages/shared/src/

# Copy server app
COPY apps/server/package.json apps/server/tsconfig.json ./apps/server/
COPY apps/server/src ./apps/server/src/

# Install all dependencies (including devDeps needed for build)
RUN pnpm install --frozen-lockfile

# Build shared first, then server
RUN pnpm --filter @fund-explainer/shared build
RUN pnpm --filter @fund-explainer/server build

# ============================================================
# Stage 2: Production runtime
# ============================================================
FROM node:20-alpine

RUN corepack enable && corepack prepare pnpm@latest --activate

# better-sqlite3 is a native module — need build tools for compilation during pnpm install
RUN apk add --no-cache python3 make g++ curl

WORKDIR /app

# Copy workspace root files
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json .npmrc ./

# Copy package manifests for workspace resolution
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/server/package.json apps/server/tsconfig.json ./apps/server/

# Install production dependencies only (compiles better-sqlite3 for Alpine)
RUN pnpm install --filter @fund-explainer/server --frozen-lockfile --prod

# Copy built artifacts from builder stage
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist/
COPY --from=builder /app/apps/server/dist ./apps/server/dist/

# Create data directory for SQLite persistent storage
RUN mkdir -p /app/apps/server/data

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

CMD ["node", "apps/server/dist/index.js"]
