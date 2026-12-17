# Built by deploy/ship.sh on the droplet from a tarball of deckwright/{app,sheds,server,site.json,domain.ts},
# with server/public already built on the shipping machine (the site build needs the monorepo's toolchain).
FROM node:22-slim
WORKDIR /srv/deckwright
RUN echo '{"type":"module"}' > package.json
COPY site.json domain.ts ./
COPY app ./app
COPY sheds ./sheds
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
RUN test -f server/public/app/main.js
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data BACKUP_DIR=/backups
EXPOSE 8080
WORKDIR /srv/deckwright/server
CMD ["node", "--no-warnings", "src/server.ts"]
