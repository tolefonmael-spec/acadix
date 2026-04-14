# Acadix — Plateforme SaaS Académique

> Plateforme de digitalisation académique multi-tenant pour les établissements scolaires et universitaires au Bénin 🇧🇯

---

## Architecture

```
acadix/
├── apps/
│   └── web/                    # Next.js 14 — Frontend
├── services/
│   ├── auth-service/           # JWT, Cognito, rôles    :3001
│   ├── academic-service/       # Écoles, classes, matières :3002
│   ├── exam-service/           # Examens, sessions, proctoring :3003
│   ├── grading-service/        # Notes, moyennes, bulletins PDF :3004
│   ├── assignment-service/     # Devoirs, rendus, fichiers :3005
│   ├── messaging-service/      # Chat, notifications :3006
│   └── billing-service/        # Abonnements, Stripe :3007
├── packages/
│   ├── database/               # Prisma schema + migrations
│   ├── shared-types/           # Types TypeScript communs
│   └── utils/                  # Helpers partagés
└── infrastructure/
    ├── docker/                 # Docker Compose local
    └── terraform/              # IaC AWS
```

---

## Prérequis

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0
- **Docker** & Docker Compose
- **AWS CLI** configuré (pour le déploiement)

---

## Démarrage rapide (développement local)

### 1. Cloner et installer

```bash
git clone https://github.com/acadix/acadix.git
cd acadix
cp .env.example .env.local
npm install
```

### 2. Démarrer l'infrastructure locale

```bash
# Lance PostgreSQL + Redis + MinIO (S3 local)
npm run docker:up

# Ou directement
docker-compose -f infrastructure/docker/docker-compose.yml up -d
```

### 3. Initialiser la base de données

```bash
# Générer le client Prisma
npm run db:generate

# Appliquer les migrations
npm run db:migrate

# Peupler avec des données de test
npm run db:seed
```

### 4. Démarrer tous les services

```bash
# Tous les services en parallèle
npm run dev

# Ou un service spécifique
npm run dev:auth
npm run dev:exam
```

### 5. Accéder à l'application

| Service | URL | Description |
|---------|-----|-------------|
| API Gateway (Nginx) | http://localhost:8080 | Point d'entrée unifié |
| auth-service | http://localhost:3001 | Authentification |
| academic-service | http://localhost:3002 | Gestion académique |
| exam-service | http://localhost:3003 | Examens |
| grading-service | http://localhost:3004 | Notes & bulletins |
| assignment-service | http://localhost:3005 | Devoirs |
| messaging-service | http://localhost:3006 | Chat |
| billing-service | http://localhost:3007 | Facturation |
| MinIO console | http://localhost:9001 | S3 local |

---

## API Routes principales

### Auth (`/api/auth`)
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/auth/login` | Connexion email + password |
| POST | `/auth/logout` | Déconnexion + révocation token |
| POST | `/auth/refresh` | Renouveler les tokens |
| POST | `/auth/forgot-password` | Demander réinitialisation |
| POST | `/auth/reset-password` | Confirmer nouveau mot de passe |
| GET  | `/auth/me` | Profil utilisateur connecté |

### Examens (`/api/exams`, `/api/sessions`)
| Méthode | Route | Description |
|---------|-------|-------------|
| GET  | `/exams` | Lister les examens |
| POST | `/exams` | Créer un examen |
| POST | `/sessions/start` | Démarrer une session |
| PUT  | `/sessions/:id/answers` | Auto-save réponses |
| POST | `/sessions/:id/submit` | Soumettre l'examen |
| GET  | `/proctoring/exam/:id/live` | Vue temps réel (prof) |

### Notes (`/api/grades`, `/api/bulletins`)
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/grades/bulk` | Saisie notes en masse |
| GET  | `/grades/averages/:student_id` | Moyennes par matière |
| GET  | `/grades/class-ranking/:class_id` | Classement classe |
| POST | `/bulletins/generate` | Générer bulletins PDF |

---

## WebSockets

| Endpoint | Usage |
|----------|-------|
| `ws://localhost:8080/exam-ws` | Proctoring temps réel |
| `ws://localhost:8080/chat-ws` | Messagerie chat |

### Authentification WebSocket
```javascript
const socket = io('http://localhost:8080', {
  path: '/exam-ws',
  auth: {
    user_id: 'uuid',
    session_id: 'uuid',
    exam_id: 'uuid',
    role: 'student' // ou 'teacher'
  }
})
```

---

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Runtime | Node.js 20 LTS |
| Framework HTTP | Fastify 4 |
| ORM | Prisma 5 |
| Base de données | PostgreSQL 15 (Aurora Serverless v2) |
| Cache / Sessions | Redis 7 (ElastiCache) |
| Auth | AWS Cognito |
| Stockage | AWS S3 / MinIO (dev) |
| WebSocket | Socket.io 4 |
| Validation | Zod |
| PDF | PDFKit |
| Paiement | Stripe |
| IaC | Terraform |
| CI/CD | GitHub Actions |
| Containers | Docker / ECS Fargate |

---

## Tests

```bash
# Tous les tests
npm test

# Un service spécifique
npm -w services/auth-service test

# Avec couverture
npm -w services/exam-service test -- --coverage
```

---

## Déploiement

```bash
# Build toutes les images Docker
docker build -f services/auth-service/Dockerfile -t acadix/auth-service .

# Déployer via Terraform
cd infrastructure/terraform/environments/prod
terraform init
terraform plan -var="db_password=..." -var="redis_auth_token=..."
terraform apply
```

Le pipeline CI/CD (`.github/workflows/ci.yml`) gère le déploiement automatique :
- **`develop`** → Staging (automatique)
- **`main`** → Production (avec approbation manuelle)

---

## Variables d'environnement

Voir `.env.example` pour la liste complète des variables requises.

Les secrets de production sont gérés via **AWS Secrets Manager** et injectés dans les containers ECS au démarrage.

---

## Licence

© 2025 Acadix · Tous droits réservés · Fabriqué au Bénin 🇧🇯
