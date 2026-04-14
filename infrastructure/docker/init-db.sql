-- Acadix — Initialisation PostgreSQL pour développement local
-- Ce script tourne automatiquement au premier démarrage de postgres

-- Extensions nécessaires
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- Recherche full-text

-- Créer l'utilisateur applicatif (en plus du superuser acadix)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'acadix_app') THEN
    CREATE ROLE acadix_app WITH LOGIN PASSWORD 'acadix_app_password';
  END IF;
END
$$;

GRANT ALL PRIVILEGES ON DATABASE acadix_dev TO acadix_app;
GRANT ALL ON SCHEMA public TO acadix_app;

-- Note: Les migrations Prisma créeront toutes les tables
-- Ce fichier prépare juste l'environnement
