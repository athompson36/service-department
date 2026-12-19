# Service Department Backend Dockerfile (Hardened, Non-Root)

FROM node:20.19-alpine

# Install Puppeteer Chromium dependencies for PDF generation
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    curl

ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

WORKDIR /app

# Install reproducible dependencies via package-lock.json
COPY package*.json ./
RUN npm ci --no-audit --no-fund

# Copy Prisma schema and generate pinned Prisma Client (matches package.json)
COPY prisma ./prisma
RUN DATABASE_URL=postgresql://dummy:dummy@localhost:5432/dummy npx prisma generate

# Copy application source
COPY tsconfig.json ./
COPY src ./src
COPY config ./config

RUN mkdir -p /app/uploads /app/logs && chown -R node:node /app

USER node

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:4000/health || exit 1

CMD ["npm", "run", "dev"]
