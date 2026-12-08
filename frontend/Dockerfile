#-------- Stage 1: Build --------
FROM node:20-alpine AS builder
WORKDIR /app

# Install all dependencies 
COPY package*.json ./ 
RUN npm ci

# Copy source and config files needed for Vite build
COPY index.html ./
COPY tsconfig*.json ./
COPY vite.config.* ./
COPY src ./src

# Bake API URL into the static JS bundle at build time
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

#-------- Stage 2: Production Runtime --------
FROM nginx:alpine AS runner

# Replace the default Nginx server configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled Vite output to Nginx's web root
COPY --from=builder /app/dist /usr/share/nginx/html

# Nginx listens on port 80 inside the container
EXPOSE 80

#Run Nginx in the foreground so Docker can manage the process

CMD ["nginx", "-g", "daemon off;"]