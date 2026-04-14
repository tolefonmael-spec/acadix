# Checklist de déploiement Acadix — Production

## Avant de déployer

### 1. Sécurité — obligatoire

- [ ] **JWT_SECRET** remplacé par une clé forte 128 chars
  ```bash
  node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```
- [ ] **Mot de passe DB** changé (plus `acadix_dev_password`)
- [ ] **Mot de passe Redis** changé
- [ ] **Fichier `.env`** ajouté dans `.gitignore` — vérifier qu'il n'est PAS dans git
  ```bash
  git status .env  # ne doit rien afficher
  ```

### 2. Base de données

- [ ] PostgreSQL accessible depuis les services (VPC ou IP whitelistée)
- [ ] Migration Prisma appliquée sur la DB de prod :
  ```bash
  cd packages/database
  npx prisma migrate deploy
  npx prisma generate
  ```
- [ ] **ProctoringLog** bien présent après migration :
  ```bash
  npx prisma db pull  # vérifier que proctoring_logs apparaît
  ```

### 3. Email

- [ ] Compte Brevo créé sur [brevo.com](https://brevo.com) (gratuit jusqu'à 300 emails/jour)
- [ ] SMTP_USER et SMTP_PASS renseignés dans `.env`
- [ ] Test d'envoi email effectué :
  ```bash
  # Créer un compte test sur la plateforme et vérifier la réception de l'email d'invitation
  ```

### 4. Paiement FedaPay

- [ ] Compte FedaPay créé sur [fedapay.com](https://fedapay.com)
- [ ] Compte vérifié (KYB complété pour recevoir les paiements)
- [ ] Clé **live** (pas sandbox) copiée dans `FEDAPAY_SECRET_KEY`
- [ ] URL de callback configurée dans le dashboard FedaPay :
  `https://acadix.bj/billing/fedapay-callback`
- [ ] Test de paiement effectué avec un vrai numéro MTN

### 5. Stockage S3

- [ ] Bucket S3 créé : `acadix-files-prod`
- [ ] Permissions bucket : privé (pas d'accès public direct)
- [ ] CloudFront configuré devant S3 pour servir les PDF bulletins
- [ ] `CDN_BASE_URL` mis à jour avec l'URL CloudFront

### 6. Infrastructure

- [ ] Docker Compose ou ECS Fargate configuré
- [ ] Nginx/Load balancer devant les services
- [ ] HTTPS activé (certificat SSL via Let's Encrypt ou ACM)
- [ ] Health checks configurés sur chaque service :
  - `GET /health` sur chaque microservice
- [ ] Redis accessible depuis tous les services (exam-service et messaging-service en ont besoin)

---

## Démarrage rapide (serveur VPS simple)

Si tu n'as pas encore AWS, voici le démarrage le plus rapide sur un VPS :

```bash
# 1. Cloner le projet
git clone https://github.com/ton-repo/acadix.git
cd acadix

# 2. Copier et remplir le .env
cp .env.example .env
nano .env  # remplir toutes les valeurs marquées CHANGER/VOTRE

# 3. Lancer l'infrastructure
docker-compose -f infrastructure/docker/docker-compose.yml up -d

# 4. Appliquer les migrations
npm run db:migrate
npm run db:generate

# 5. Démarrer tous les services
npm run dev  # dev
# ou
npm run build && npm run start  # prod
```

---

## Commandes utiles post-déploiement

```bash
# Vérifier que tous les services répondent
curl https://acadix.bj/health
curl https://acadix.bj/api/auth/me  # doit retourner 401

# Voir les logs d'un service
docker logs acadix-auth-service -f
docker logs acadix-exam-service -f

# Relancer un service
docker restart acadix-grading-service

# Appliquer une migration sans downtime
cd packages/database
npx prisma migrate deploy
```

---

## Variables à changer impérativement avant la première démo client

| Variable | Valeur actuelle (dev) | Action requise |
|---|---|---|
| `JWT_SECRET` | `acadix_jwt_secret_change_in_production_256bits` | Générer 128 chars |
| `DATABASE_URL` | localhost | Pointer vers PostgreSQL prod |
| `FEDAPAY_SECRET_KEY` | absent | Créer compte FedaPay |
| `SMTP_USER` / `SMTP_PASS` | vide (Ethereal) | Configurer Brevo |
| `S3_BUCKET` | `acadix-files-dev` | Créer bucket prod |
| `APP_URL` | `http://localhost:3000` | `https://acadix.bj` |

---

*Checklist générée par Claude pour Acadix — avril 2025*
