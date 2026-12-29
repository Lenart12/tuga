FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN DATA_DIR=/tmp/build-data npm run build && npm prune --omit=dev

FROM node:26-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data TZ=Europe/Ljubljana
COPY --from=build /app/package.json /app/server.js ./
COPY --from=build /app/src/live.js ./src/live.js
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO /dev/null http://127.0.0.1:3000/tv || exit 1
CMD ["node", "server.js"]
