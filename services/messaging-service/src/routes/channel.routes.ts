import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse } from '@acadix/utils'

const prisma = new PrismaClient()

export async function channelRoutes(app: FastifyInstance) {

  app.get('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const channels = await prisma.channel.findMany({
      where: { school_id: auth.school_id! },
      include: {
        _count: { select: { messages: true, members: true } },
        class: { select: { id: true, name: true } },
      },
      orderBy: { created_at: 'desc' },
    })
    return reply.send(successResponse(channels))
  })

  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })
    const body = z.object({
      name:     z.string().min(1),
      type:     z.enum(['CLASS', 'SUBJECT', 'ANNOUNCEMENT', 'DIRECT']).default('SUBJECT'),
      class_id: z.string().uuid().optional(),
    }).parse(request.body)

    const channel = await prisma.channel.create({
      data: {
        ...body,
        school_id:  auth.school_id!,
        created_by: auth.user_id,
      },
    })
    return reply.status(201).send(successResponse(channel))
  })
}
