FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY web ./web
ENV PORT=8080 DB_PATH=/data/coi.db
VOLUME /data
EXPOSE 8080
CMD ["node", "--no-warnings", "src/server.js"]
