# EchoRealm web client (Next.js standalone output)

# ---- deps: full install, reused by docker-compose.dev.yml for `next dev` ----
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
# Lets the dev container run as a normal user, so it leaves no root-owned files in your folder
RUN mkdir .next && chown node:node .next node_modules

# ---- builder ----
FROM node:22-slim AS builder
WORKDIR /app
# NEXT_PUBLIC_* values are inlined into the browser bundle at build time,
# so they must be build args, not runtime env. The backend URL is the one
# the *browser* calls (e.g. http://localhost:8000), not a Docker hostname.
ARG NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID=
ENV NEXT_PUBLIC_BACKEND_URL=$NEXT_PUBLIC_BACKEND_URL \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- runner: only the standalone server + static assets ----
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
