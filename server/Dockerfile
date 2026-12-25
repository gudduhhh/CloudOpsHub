FROM oven/bun:1.5-alpine
RUN apk upgrade --no-cache

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

EXPOSE 4000

CMD ["bun", "run", "index.ts"]
