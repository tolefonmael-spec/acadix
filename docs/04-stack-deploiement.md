# Acadix — Stack Technique & Déploiement

## Stack Technique Complète

### Frontend
| Technologie | Version | Usage |
|-------------|---------|-------|
| Next.js | 14 (App Router) | Framework React SSR/SSG |
| TypeScript | 5.x | Typage statique |
| Tailwind CSS | 3.x | Styling utilitaire |
| shadcn/ui | latest | Composants UI accessibles |
| TanStack Query | v5 | Cache et synchronisation serveur |
| Zustand | v4 | State management global |
| Socket.io-client | v4 | WebSocket (chat, examens live) |
| React Hook Form | v7 | Gestion des formulaires |
| Zod | v3 | Validation schémas |
| Recharts | v2 | Graphiques dashboard |
| React PDF | v3 | Prévisualisation bulletins |
| date-fns | v3 | Manipulation dates |

### Backend (par service)
| Technologie | Usage |
|-------------|-------|
| Node.js 20 LTS | Runtime |
| Fastify v4 | Framework HTTP (plus rapide qu'Express) |
| TypeScript | Typage |
| Prisma v5 | ORM PostgreSQL |
| ioredis | Client Redis |
| Socket.io | WebSocket server |
| Bull/BullMQ | Queue de jobs |
| Zod | Validation |
| Pino | Logging structuré |
| Jest + Supertest | Tests |

### Infrastructure
| Service | Usage |
|---------|-------|
| AWS ECS Fargate | Containers microservices |
| AWS Aurora PostgreSQL v2 | Base de données principale |
| AWS ElastiCache Redis 7 | Cache, sessions, pub/sub |
| AWS S3 | Stockage fichiers |
| AWS CloudFront | CDN |
| AWS API Gateway v2 | HTTP + WebSocket routing |
| AWS Cognito | Authentification |
| AWS Lambda | Fonctions serverless (PDF, cron) |
| AWS Step Functions | Workflows |
| AWS SQS/SNS | Messaging async |
| AWS OpenSearch | Recherche full-text |
| AWS WAF | Firewall applicatif |
| AWS KMS | Gestion des clés de chiffrement |
| Terraform | IaC |
| GitHub Actions | CI/CD |
| Docker | Containerisation |

---

## Organisation du Monorepo

```
acadix/
├── apps/
│   ├── web/                         # Next.js 14
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   │   ├── login/page.tsx
│   │   │   │   ├── register/page.tsx
│   │   │   │   └── forgot-password/page.tsx
│   │   │   ├── (dashboard)/
│   │   │   │   ├── layout.tsx       # Layout avec sidebar
│   │   │   │   ├── admin/
│   │   │   │   │   ├── page.tsx     # Dashboard admin
│   │   │   │   │   ├── students/    # Gestion étudiants
│   │   │   │   │   ├── teachers/    # Gestion profs
│   │   │   │   │   ├── classes/     # Gestion classes
│   │   │   │   │   ├── subjects/    # Gestion matières
│   │   │   │   │   ├── bulletins/   # Génération bulletins
│   │   │   │   │   └── settings/    # Paramètres école
│   │   │   │   ├── teacher/
│   │   │   │   │   ├── page.tsx     # Dashboard prof
│   │   │   │   │   ├── assignments/ # Devoirs
│   │   │   │   │   ├── exams/       # Examens
│   │   │   │   │   ├── grading/     # Correction
│   │   │   │   │   └── students/    # Mes étudiants
│   │   │   │   └── student/
│   │   │   │       ├── page.tsx     # Dashboard étudiant
│   │   │   │       ├── assignments/ # Mes devoirs
│   │   │   │       ├── grades/      # Mes notes
│   │   │   │       └── schedule/    # Emploi du temps
│   │   │   ├── exam/
│   │   │   │   └── [sessionId]/     # Interface examen sécurisé
│   │   │   ├── chat/                # Messagerie Teams-like
│   │   │   └── superadmin/          # Gestion plateforme
│   │   ├── components/
│   │   │   ├── ui/                  # Composants de base (shadcn)
│   │   │   ├── layout/              # Sidebar, Header, Nav
│   │   │   ├── dashboard/           # Widgets dashboard
│   │   │   ├── exam/                # Composants d'examen
│   │   │   ├── grading/             # Interface correction
│   │   │   └── chat/                # Messagerie
│   │   ├── lib/
│   │   │   ├── api.ts               # Client API
│   │   │   ├── auth.ts              # Helpers Cognito
│   │   │   ├── socket.ts            # Client WebSocket
│   │   │   └── utils.ts
│   │   └── hooks/                   # Custom React hooks
│   └── mobile/                      # React Native (Phase 2)
│
├── services/
│   ├── auth-service/
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   ├── middleware/
│   │   │   └── handlers/
│   │   ├── Dockerfile
│   │   └── package.json
│   ├── academic-service/
│   ├── exam-service/
│   ├── grading-service/
│   ├── assignment-service/
│   ├── messaging-service/
│   └── billing-service/
│
├── packages/
│   ├── database/                    # Prisma schema + migrations
│   ├── shared-types/                # Types TypeScript communs
│   ├── ui-components/               # Bibliothèque composants
│   └── utils/                       # Fonctions utilitaires
│
├── infrastructure/
│   ├── terraform/
│   │   ├── modules/
│   │   │   ├── vpc/
│   │   │   ├── ecs/
│   │   │   ├── rds/
│   │   │   ├── redis/
│   │   │   ├── s3/
│   │   │   ├── cognito/
│   │   │   └── cloudfront/
│   │   ├── environments/
│   │   │   ├── dev/
│   │   │   ├── staging/
│   │   │   └── prod/
│   │   └── main.tf
│   └── docker/
│       └── docker-compose.yml       # Dev local
│
└── .github/
    └── workflows/
        ├── ci.yml                   # Tests sur PR
        ├── deploy-staging.yml       # Deploy auto sur main
        └── deploy-prod.yml          # Deploy prod sur tag
```

---

## Pipeline CI/CD

```yaml
# .github/workflows/ci.yml
name: CI

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm run test
      - run: npm run build

  deploy-staging:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to ECS Fargate
        run: |
          aws ecs update-service \
            --cluster acadix-staging \
            --service $SERVICE_NAME \
            --force-new-deployment
```

---

## Variables d'Environnement

```env
# apps/web/.env.local
NEXT_PUBLIC_API_URL=https://api.acadix.bj
NEXT_PUBLIC_WS_URL=wss://ws.acadix.bj
NEXT_PUBLIC_COGNITO_USER_POOL_ID=us-east-1_XXXXXXX
NEXT_PUBLIC_COGNITO_CLIENT_ID=XXXXXXXXXXXXXXXXXXXXXXXX

# services/exam-service/.env
DATABASE_URL=postgresql://user:pass@aurora-cluster/acadix
REDIS_URL=redis://elasticache-cluster:6379
AWS_REGION=af-south-1
S3_BUCKET=acadix-files-prod
JWT_SECRET=... (géré par AWS Secrets Manager)
```

---

## Monitoring & Observabilité

```
Métriques métier (CloudWatch):
  - Nombre d'examens actifs
  - Étudiants connectés simultanément
  - Taux de soumission dans les temps
  - Alertes proctoring par examen

Métriques infra:
  - CPU/Mémoire ECS par service
  - Latence API Gateway P50/P95/P99
  - Connexions actives RDS/Redis
  - Taux d'erreur 4xx/5xx

Alertes PagerDuty:
  - Latence > 500ms P95 pendant 5 min
  - Taux d'erreur > 1% pendant 2 min
  - RDS CPU > 80%
  - Redis mémoire > 90%
```
