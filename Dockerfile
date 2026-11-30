FROM node:26-trixie-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/

FROM base AS build
RUN npm ci --no-audit --no-fund
COPY shared/src shared/src
COPY client client
RUN npm run build -w @matcha/client

FROM base AS dependencies
RUN npm ci --omit=dev --workspace @matcha/server --no-audit --no-fund

FROM node:26-trixie-slim
ARG VERSION
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependencies /app ./
RUN test -n "$VERSION" && npm pkg set version="$VERSION"
COPY shared/src shared/src
COPY server/src server/src
COPY server/scripts server/scripts
COPY server/migrations server/migrations
COPY --from=build /app/client/dist client/dist
COPY deploy/compose.yml /deploy/compose.yml
USER node
EXPOSE 3000
CMD ["node", "server/src/main.ts"]
