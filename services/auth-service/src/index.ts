// services/auth-service/src/index.ts
import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import { globalErrorHandler } from '@acadix/utils'
import { authRoutes } from './routes/auth.routes'
import { userRoutes } from './routes/user.routes'

const PORT = parseInt(process.env.PORT ?? '3001')

export const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
    transport: process.env.NODE_ENV === 'development'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
  },
})

async function bootstrap() {
  // CORS : accepter toutes les origines définies dans .env
  // Si ALLOWED_ORIGINS est vide → accepter localhost:3000 par défaut
  const origins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
    : ['http://localhost:3000']

  await app.register(cors, { origin: origins, credentials: true })
  await app.register(helmet, { contentSecurityPolicy: false })

  app.setErrorHandler(globalErrorHandler)

  // Health check — permet de vérifier que le service tourne
  app.get('/health', async () => ({
    status: 'ok',
    service: 'auth-service',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  }))

  // Routes auth sous /auth (login, logout, register, etc.)
  await app.register(authRoutes, { prefix: '/auth' })
  // Routes utilisateurs sous /users
  await app.register(userRoutes, { prefix: '/users' })

  await app.listen({ port: PORT, host: '0.0.0.0' })
  app.log.info(`🔑 auth-service démarré sur le port ${PORT}`)
}

bootstrap().catch(err => {
  console.error('Erreur démarrage auth-service:', err)
  process.exit(1)
})
