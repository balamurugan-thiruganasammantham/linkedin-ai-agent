FROM node:20-slim

WORKDIR /app

# Install system dependencies for sharp
RUN apt-get update && apt-get install -y --no-install-recommends \
    libvips-dev \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --only=production

COPY . .

RUN mkdir -p data logs data/cache

EXPOSE 3000

CMD ["node", "src/index.js"]
