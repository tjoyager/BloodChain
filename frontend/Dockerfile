FROM node:20-alpine AS base

# Install dependencies required by node-gyp if any
RUN apk add --no-cache libc6-compat

WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json package-lock.json* ./
RUN npm install

# Copy application source
COPY . .

# Environment variables
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

EXPOSE 3000

# Default command for development container
CMD ["npm", "run", "dev"]
