# Development Dockerfile for PROPER Management Backend

FROM node:20-alpine

# Install Prisma CLI globally for migrations
RUN npm install -g prisma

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

