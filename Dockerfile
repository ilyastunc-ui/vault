FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
ENV DATABASE_URL="postgresql://postgres:postgres_password@postgres:5432/vault_demo"
RUN npm run prisma:generate
RUN npm run build

EXPOSE 3000

CMD ["node", "--watch", "--preserveWatchOutput", "--max-old-space-size", "4096"]
