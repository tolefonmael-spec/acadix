// services/messaging-service/src/index.ts
import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import { Server } from 'socket.io'
import { globalErrorHandler } from '@acadix/utils'
import { channelRoutes } from './routes/channel.routes'
import { messageRoutes } from './routes/message.routes'
import { notificationRoutes } from './routes/notification.routes'
import { registerChatHandlers } from './lib/chat-socket'

const PORT = parseInt(process.env.PORT ?? '3006')
export const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } })

async function bootstrap() {
  const _origins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o: string) => o.trim())
    : ['http://localhost:3000']

  await app.register(cors, { origin: _origins, credentials: true })
  await app.register(helmet, { contentSecurityPolicy: false })
  app.setErrorHandler(globalErrorHandler)

  app.get('/health', async () => ({ status: 'ok', service: 'messaging-service' }))

  await app.register(channelRoutes, { prefix: '/channels' })
  await app.register(messageRoutes, { prefix: '/messages' })
  await app.register(notificationRoutes, { prefix: '/notifications' })

  await app.listen({ port: PORT, host: '0.0.0.0' })

  // Socket.io — sans Redis adapter en dev (mode standalone suffisant)
  const io = new Server((app.server as any), {
    cors: { origin: _origins, credentials: true },
    path: '/chat-ws',
  })

  registerChatHandlers(io)
  app.log.info(`💬 messaging-service démarré sur le port ${PORT}`)
}

bootstrap().catch(err => { console.error(err); process.exit(1) })
