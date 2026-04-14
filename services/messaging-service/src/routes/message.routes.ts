import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse } from '@acadix/utils'

const prisma = new PrismaClient()

export async function messageRoutes(app: FastifyInstance) {

  app.get('/channel/:channelId', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const { channelId } = request.params as { channelId: string }
    const query = request.query as any
    const limit = parseInt(query.limit ?? '50')

    const messages = await prisma.message.findMany({
      where: { channel_id: channelId },
      take: limit,
      orderBy: { sent_at: 'desc' },
      include: {
        sender: { select: { id: true, first_name: true, last_name: true, avatar_url: true } },
      },
    })
    return reply.send(successResponse(messages.reverse()))
  })

  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const body = z.object({
      channel_id: z.string().uuid(),
      content:    z.string().min(1),
    }).parse(request.body)

    const message = await prisma.message.create({
      data: { ...body, sender_id: auth.user_id },
      include: {
        sender: { select: { id: true, first_name: true, last_name: true } },
      },
    })
    return reply.status(201).send(successResponse(message))
  })
}
