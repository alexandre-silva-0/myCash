# Versão web do app (usada pelo deploy no home server).
# Gera os arquivos estáticos com "expo export" e serve com nginx, que também
# encaminha /auth, /finance e /health para o gateway (mesmo endereço para tudo).

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# "/" = a API fica no mesmo endereço do site (o nginx repassa para o gateway).
ENV EXPO_PUBLIC_API_URL=/
RUN npx expo export --platform web --output-dir dist

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-security.conf /etc/nginx/mycash-security.conf
COPY --from=build /app/dist /usr/share/nginx/html
