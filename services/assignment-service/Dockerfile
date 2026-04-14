# services/assignment-service/Dockerfile
# Multi-stage build — production optimisée

# ── Stage 1: Build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copier les fichiers de configuration du monorepo
COPY package.json tsconfig.base.json ./
COPY packages/database/package.json ./packages/database/
COPY packages/utils/package.json ./packages/utils/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY services/assignment-service/package.json ./services/assignment-service/

# Installer toutes les dépendances (dev incluses pour le build)
RUN npm install --workspaces --if-present

# Copier le code source
COPY packages/ ./packages/
COPY services/assignment-service/ ./services/assignment-service/

# Générer le client Prisma
RUN npm -w packages/database run generate

# Compiler TypeScript
RUN npm -w services/assignment-service run build

# ── Stage 2: Production ────────────────────────────────────────────────────────
FROM node:20-alpine AS production

# Créer un utilisateur non-root
RUN addgroup -S acadix && adduser -S acadix -G acadix

WORKDIR /app

# Variables d'environnement par défaut
ENV NODE_ENV=production
ENV PORT=3005

# Copier uniquement les fichiers nécessaires depuis le builder
COPY --from=builder /app/services/assignment-service/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages

# Changer le propriétaire
RUN chown -R acadix:acadix /app
USER acadix

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:${PORT}/health || exit 1

EXPOSE ${PORT}

CMD ["node", "dist/index.js"]
