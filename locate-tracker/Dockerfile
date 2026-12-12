# Zero-dependency Node server: static site + Stripe Checkout (off until keys are set).
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY server/ server/
COPY web/ web/
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
USER node
CMD ["node", "server/server.js"]
