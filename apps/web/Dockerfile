# ============================================================
# Stage 1: Build the uni-app H5 frontend
# ============================================================
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace root files for pnpm workspace resolution
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json .npmrc ./

# Copy shared package (dependency of web)
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY packages/shared/src ./packages/shared/src/

# Copy web app
COPY apps/web/package.json apps/web/tsconfig.json apps/web/vite.config.ts apps/web/vitest.config.ts apps/web/index.html ./apps/web/
COPY apps/web/src ./apps/web/src/

# Install all dependencies
RUN pnpm install --frozen-lockfile

# Build shared first, then web
RUN pnpm --filter @fund-explainer/shared build
RUN pnpm --filter @fund-explainer/web build

# ============================================================
# Stage 2: Serve with Nginx
# ============================================================
FROM nginx:alpine

# Remove default nginx config
RUN rm -f /etc/nginx/conf.d/default.conf

# Custom nginx config for SPA routing
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf

# Copy built files from builder stage
COPY --from=builder /app/apps/web/dist/build/h5 /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:80/ || exit 1
