# Acadix — Architecture Générale

## Vue d'ensemble

Acadix est une plateforme SaaS multi-tenant de digitalisation académique destinée aux établissements scolaires et universitaires au Bénin. Elle centralise l'ensemble du fonctionnement académique : examens, devoirs, notes, bulletins, et communication pédagogique.

---

## 1. Architecture Multi-Tenant

### Principe d'isolation
Chaque établissement (tenant) dispose de :
- Un **schéma PostgreSQL dédié** (`tenant_{school_id}`)
- Des **fichiers S3 préfixés** (`s3://acadix-files/{tenant_id}/...`)
- Un **JWT contenant `tenant_id`** validé à chaque requête
- Des **Row-Level Security policies** sur toutes les tables

### Identification d'un tenant
```
JWT Claims:
{
  "sub": "user_cognito_id",
  "tenant_id": "school_abc123",
  "school_id": "school_abc123",
  "role": "teacher",
  "exp": 1700000000
}
```

---

## 2. Couches de l'Architecture

```
[Clients] → [CloudFront + WAF] → [API Gateway] → [Microservices ECS Fargate]
                                      ↕
                               [AWS Cognito Auth]
                                      ↕
              [Aurora PostgreSQL] [ElastiCache Redis] [S3] [OpenSearch]
                                      ↕
                            [SQS/SNS Message Bus]
                                      ↕
                     [CloudWatch + X-Ray + Grafana Monitoring]
```

---

## 3. Microservices

| Service | Responsabilité | Port |
|---------|---------------|------|
| `auth-service` | JWT, rôles, permissions, sessions | 3001 |
| `academic-service` | Écoles, classes, matières, étudiants | 3002 |
| `exam-service` | Création examens, sessions, proctoring | 3003 |
| `grading-service` | Notes, moyennes, bulletins PDF | 3004 |
| `assignment-service` | Devoirs, rendus, fichiers | 3005 |
| `messaging-service` | Chat WebSocket, notifications push | 3006 |
| `billing-service` | Abonnements, licences, Stripe | 3007 |

---

## 4. Services AWS Utilisés

| Service AWS | Usage |
|------------|-------|
| **Cognito** | Authentification, MFA, User Pools par tenant |
| **ECS Fargate** | Containers microservices, auto-scaling |
| **Aurora PostgreSQL** | Base de données principale, Serverless v2 |
| **ElastiCache Redis** | Sessions, cache, pub/sub, rate limiting |
| **S3** | Fichiers, copies d'examens, bulletins PDF |
| **CloudFront** | CDN, cache statique, accélération globale |
| **API Gateway** | Routing REST + WebSocket, rate limiting |
| **Lambda** | Génération PDF bulletins, tâches async |
| **Step Functions** | Workflows complexes (correction automatique) |
| **SQS/SNS** | Découplage services, notifications |
| **OpenSearch** | Recherche full-text |
| **WAF** | Protection DDoS, injection SQL, XSS |
| **GuardDuty** | Détection de menaces |
| **Shield Standard** | Protection DDoS niveau réseau |
| **KMS** | Chiffrement des données sensibles |
| **CloudWatch** | Logs, métriques, alertes |
| **X-Ray** | Tracing distribué |

---

## 5. Sécurité

### Chiffrement
- **At rest** : AES-256 via AWS KMS pour RDS, S3, Redis
- **In transit** : TLS 1.3 obligatoire sur tous les endpoints

### Authentification
- Cognito User Pools avec MFA optionnel (TOTP)
- Refresh token rotation automatique
- Blacklist JWT via Redis au logout

### Isolation des données
- Row-Level Security PostgreSQL : `SET app.tenant_id = '{tenant_id}'`
- IAM policies S3 restrictives par préfixe tenant
- VPC privé, pas d'accès direct aux bases de données

---

## 6. Scalabilité

### Dimensionnement cible
- **10 000 étudiants simultanés** pendant les examens
- **< 200ms** de latence P95 sur les APIs critiques
- **99.9% uptime** (< 9h downtime/an)

### Stratégies
- ECS Fargate avec auto-scaling sur CPU/mémoire
- Aurora Read Replicas pour les requêtes de lecture
- Redis Cluster pour la haute disponibilité du cache
- CloudFront pour absorber les pics de trafic statique

---

## 7. Modèles de Tarification SaaS

| Plan | Prix/mois | Étudiants max | Stockage |
|------|-----------|---------------|---------|
| Starter | 50 000 FCFA | 200 | 10 GB |
| Pro | 150 000 FCFA | 1 000 | 50 GB |
| Enterprise | Négocié | Illimité | Illimité |
