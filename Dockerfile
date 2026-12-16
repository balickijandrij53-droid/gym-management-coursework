FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm install
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
COPY tests ./tests
COPY scripts ./scripts
EXPOSE 3000
CMD ["sh","-c","npx prisma migrate deploy && node src/server.js"]
