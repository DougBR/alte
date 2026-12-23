# Build from the repository root: docker build -f server/Dockerfile -t velha-server .
FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server
COPY shared shared
COPY server/src server/src
RUN mkdir /data && chown node /data
USER node
ENV PORT=8080 DATABASE_PATH=/data/velha.db TRUST_PROXY=true
VOLUME /data
EXPOSE 8080
CMD ["node", "server/src/index.js"]
