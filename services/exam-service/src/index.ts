// services/exam-service/src/index.ts
import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import { Server } from 'socket.io'
import { globalErrorHandler } from '@acadix/utils'
import { examRoutes } from './routes/exam.routes'
import { sessionRoutes } from './routes/session.routes'
import { proctoringRoutes } from './routes/proctoring.routes'
import { registerSocketHandlers } from './lib/socket'

const PORT = parseInt(process.env.PORT ?? '3003')

export const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } })

async function bootstrap() {
  // CORS sécurisé — ne plante plus si ALLOWED_ORIGINS est absent
  const _origins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o: string) => o.trim())
    : ['http://localhost:3000']

  await app.register(cors, { origin: _origins, credentials: true })
  await app.register(helmet, { contentSecurityPolicy: false })
  // Rate limit sans Redis — en mémoire, suffisant en dev
  app.setErrorHandler(globalErrorHandler)

  app.get('/health', async () => ({
    status: 'ok', service: 'exam-service', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString(),
  }))

  await app.register(examRoutes,       { prefix: '/exams' })
  await app.register(sessionRoutes,    { prefix: '/sessions' })
  await app.register(proctoringRoutes, { prefix: '/proctoring' })

  await app.listen({ port: PORT, host: '0.0.0.0' })

  // Socket.io pour le live proctoring — sans Redis en dev
  const io = new Server((app.server as any), {
    cors: { origin: _origins, credentials: true },
    path: '/exam-ws',
  })
  registerSocketHandlers(io)

  app.log.info(`📝 exam-service démarré sur le port ${PORT}`)
}

bootstrap().catch(err => { console.error(err); process.exit(1) })
