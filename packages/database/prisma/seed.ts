// packages/database/prisma/seed.ts
// BASE VIDE — aucune donnée de démonstration
// La première inscription crée le premier établissement et son directeur
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('✅ Base de données Acadix initialisée — aucune donnée insérée.')
  console.log('   Rendez-vous sur http://localhost:3000/register pour créer votre établissement.')
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
