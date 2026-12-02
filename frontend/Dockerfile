FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# REACT_APP_* is baked into the bundle at build time; it is the URL the BROWSER uses to reach agent-api.
ARG REACT_APP_AI_URL=http://localhost:8080
ENV REACT_APP_AI_URL=$REACT_APP_AI_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
