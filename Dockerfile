FROM node:20-bookworm-slim

RUN sed -i 's/deb.debian.org/mirrors.aliyun.com/g' /etc/apt/sources.list.d/debian.sources && \
    npm config set registry https://registry.npmmirror.com && \
    npm install -g pnpm && \
    apt-get update && \
    apt-get install -y --no-install-recommends python3 make gcc g++ && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/server/package.json ./apps/server/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/

RUN echo "registry=https://registry.npmmirror.com" > .npmrc && \
    pnpm install --frozen-lockfile

COPY packages/shared ./packages/shared
RUN pnpm --filter @fund-explainer/shared build

COPY apps/web ./apps/web
ENV VITE_API_BASE_URL=
RUN pnpm --filter @fund-explainer/web build

COPY apps/server ./apps/server
COPY .env.example ./

EXPOSE 3000

ENV NODE_ENV=production
ENV SERVE_STATIC=true

CMD ["pnpm", "--filter", "@fund-explainer/server", "dev:no-watch"]
