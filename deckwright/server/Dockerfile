# Build from the deckwright/ folder: docker build -f server/Dockerfile .
FROM node:22-slim
WORKDIR /srv/deckwright
COPY app ./app
COPY sheds ./sheds
COPY site ./site
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
RUN cd server && node scripts/build.js
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
EXPOSE 8080
WORKDIR /srv/deckwright/server
CMD ["node", "--no-warnings", "src/server.js"]
