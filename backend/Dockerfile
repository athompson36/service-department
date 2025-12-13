# Development Dockerfile for The Service Department Backend

FROM node:20-alpine

# Install Prisma CLI globally for migrations
RUN npm install -g prisma

# Install Puppeteer dependencies for PDF generation
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Set Puppeteer to use system Chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy Prisma schema
COPY prisma ./prisma
COPY prisma.config.ts ./

# Generate Prisma Client (with dummy DATABASE_URL for build)
# The actual DATABASE_URL will be set at runtime
RUN DATABASE_URL=postgresql://dummy:dummy@localhost:5432/dummy npx prisma generate || echo "Prisma generate will run at runtime"

# Copy application code
COPY . .

# Expose port
EXPOSE 4000

# Default command (can be overridden in docker-compose)
CMD ["npm", "run", "dev"]

