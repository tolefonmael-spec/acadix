// services/academic-service/src/index.ts
import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import { globalErrorHandler } from '@acadix/utils'
import { schoolRoutes } from './routes/school.routes'
import { classRoutes } from './routes/class.routes'
import { subjectRoutes } from './routes/subject.routes'
import { enrollmentRoutes } from './routes/enrollment.routes'

const PORT = parseInt(process.env.PORT ?? '3002')
export const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } })

async function bootstrap() {
  const _origins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o: string) => o.trim())
    : ['http://localhost:3000']

  await app.register(cors, { origin: _origins, credentials: true })
  await app.register(helmet, { contentSecurityPolicy: false })
  app.setErrorHandler(globalErrorHandler)

  app.get('/health', async () => ({
    status: 'ok', service: 'academic-service', uptime: Math.round(process.uptime()),
  }))

  await app.register(schoolRoutes,     { prefix: '/schools' })
  await app.register(classRoutes,      { prefix: '/classes' })
  await app.register(subjectRoutes,    { prefix: '/subjects' })
  await app.register(enrollmentRoutes, { prefix: '/enrollments' })

  await app.listen({ port: PORT, host: '0.0.0.0' })
  app.log.info(`🏫 academic-service démarré sur le port ${PORT}`)
}

bootstrap().catch(err => { console.error(err); process.exit(1) })
