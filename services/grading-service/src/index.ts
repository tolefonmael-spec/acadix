// services/grading-service/src/index.ts
import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import { globalErrorHandler } from '@acadix/utils'
import { gradeRoutes } from './routes/grade.routes'
import { bulletinRoutes } from './routes/bulletin.routes'

const PORT = parseInt(process.env.PORT ?? '3004')

export const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } })

async function bootstrap() {
  const _origins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((o: string) => o.trim()) : ['http://localhost:3000']
  await app.register(cors, { origin: _origins, credentials: true })
  await app.register(helmet, { contentSecurityPolicy: false })
  app.setErrorHandler(globalErrorHandler)

  app.get('/health', async () => ({
    status: 'ok', service: 'grading-service', uptime: process.uptime(),
  }))

  await app.register(gradeRoutes, { prefix: '/grades' })
  await app.register(bulletinRoutes, { prefix: '/bulletins' })

  await app.listen({ port: PORT, host: '0.0.0.0' })
  app.log.info(`📊 grading-service listening on port ${PORT}`)
}

bootstrap().catch(err => { console.error(err); process.exit(1) })
