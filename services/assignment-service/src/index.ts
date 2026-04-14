// services/assignment-service/src/index.ts
import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import { globalErrorHandler } from '@acadix/utils'
import { assignmentRoutes } from './routes/assignment.routes'
import { submissionRoutes } from './routes/submission.routes'

const PORT = parseInt(process.env.PORT ?? '3005')
export const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } })

async function bootstrap() {
  const _origins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((o: string) => o.trim()) : ['http://localhost:3000']
  await app.register(cors, { origin: _origins, credentials: true })
  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } }) // 50 MB max
  app.setErrorHandler(globalErrorHandler)

  app.get('/health', async () => ({ status: 'ok', service: 'assignment-service' }))

  await app.register(assignmentRoutes, { prefix: '/assignments' })
  await app.register(submissionRoutes, { prefix: '/submissions' })

  await app.listen({ port: PORT, host: '0.0.0.0' })
  app.log.info(`📋 assignment-service listening on port ${PORT}`)
}

bootstrap().catch(err => { console.error(err); process.exit(1) })
