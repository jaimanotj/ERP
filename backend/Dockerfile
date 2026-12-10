#-------- Stage 1: Build --------
FROM node:20-alpine AS builder
WORKDIR /app

# Install OpenSSL
RUN apk add --no-cache openssl

# Install all dependencies (including devDependencies for Typescript)
COPY package*.json ./
RUN npm ci

# Generate Prisma Client
COPY prisma ./prisma
RUN npx prisma generate

# Compile Typescript to dist/
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Remove devDependencies so only production packages remain
RUN npm prune --omit=dev

#-------- Stage 2: Production Runtime --------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
RUN apk add --no-cache openssl

# Copy only necessary runtime artifacts from the builder stage
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

# Switch to built-in non root 'node' user for security
USER node

EXPOSE 5000

# Run migrations and start the compiled app directly with node (better signal handling than npm)
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
