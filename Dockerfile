FROM node:22-bookworm-slim
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Compilation checks the DB configuration; dynamic pages connect only at runtime.
RUN DATABASE_URL=postgresql://build@localhost/blitz npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "npx drizzle-kit push --force && npm run start -- --hostname 0.0.0.0"]
