# EchoRealm API (Express + Socket.IO)
# Debian slim: bcrypt installs a prebuilt binary, so no compiler is needed.

# ---- deps: full install, reused by docker-compose.dev.yml for nodemon ----
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- runner: production image ----
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
# multer writes uploads here before pushing them to Cloudinary
RUN mkdir -p public/temp && chown -R node:node /app
USER node
EXPOSE 8000
CMD ["node", "src/index.js"]
