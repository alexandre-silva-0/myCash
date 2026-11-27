# syntax=docker/dockerfile:1
# Imagem de um serviço do backend. Escolha qual com --build-arg SERVICE=auth|finance|gateway.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY services/auth/package.json services/auth/
COPY services/finance/package.json services/finance/
COPY services/gateway/package.json services/gateway/
RUN npm ci --no-audit --no-fund
COPY packages packages
COPY services services
COPY scripts scripts
ARG SERVICE
RUN node scripts/build-service.mjs "${SERVICE}"

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY services/auth/package.json services/auth/
COPY services/finance/package.json services/finance/
COPY services/gateway/package.json services/gateway/
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
ARG SERVICE
COPY --from=build /app/services/${SERVICE}/dist ./dist
USER node
CMD ["node", "--enable-source-maps", "dist/server.mjs"]
