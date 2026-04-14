// services/messaging-service/src/routes/notification.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { successResponse, requireRole } from '@acadix/utils'

const prisma = new PrismaClient()

export async function notificationRoutes(app: FastifyInstance) {

  /** GET /notifications — notifications de l'utilisateur connecté */
  app.get('/', async (request, reply) => {
    const tenant = (request as any).tenant
    const query = request.query as any

    const notifications = await prisma.notification.findMany({
      where: {
        user_id: tenant.user_id,
        ...(query.unread === 'true' && { read: false }),
      },
      orderBy: { created_at: 'desc' },
      take: 50,
    })

    const unread_count = await prisma.notification.count({
      where: { user_id: tenant.user_id, read: false },
    })

    return reply.send(successResponse({ notifications, unread_count }))
  })

  /** PATCH /notifications/:id/read */
  app.patch('/:id/read', async (request, reply) => {
    const tenant = (request as any).tenant
    const { id } = request.params as { id: string }

    await prisma.notification.updateMany({
      where: { id, user_id: tenant.user_id },
      data: { read: true },
    })
    return reply.send(successResponse(null, 'Notification marquée comme lue'))
  })

  /** PATCH /notifications/read-all */
  app.patch('/read-all', async (request, reply) => {
    const tenant = (request as any).tenant

    await prisma.notification.updateMany({
      where: { user_id: tenant.user_id, read: false },
      data: { read: true },
    })
    return reply.send(successResponse(null, 'Toutes les notifications marquées comme lues'))
  })

  /** POST /notifications/broadcast — envoyer à un groupe (admin) */
  app.post('/broadcast', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN')

    const body = z.object({
      title: z.string(),
      body: z.string(),
      type: z.string().default('ANNOUNCEMENT'),
      target: z.enum(['all', 'students', 'teachers', 'parents']).default('all'),
      data: z.record(z.unknown()).optional(),
    }).parse(request.body)

    const roleMap = {
      all: undefined,
      students: 'STUDENT' as const,
      teachers: 'TEACHER' as const,
      parents: 'PARENT' as const,
    }

    const users = await prisma.user.findMany({
      where: {
        school_id: tenant.school_id,
        active: true,
        ...(roleMap[body.target] && { role: roleMap[body.target] }),
      },
      select: { id: true },
    })

    await prisma.notification.createMany({
      data: users.map(u => ({
        user_id: u.id,
        title: body.title,
        body: body.body,
        type: body.type,
        data: body.data,
      })),
    })

    return reply.send(successResponse({
      sent_to: users.length,
    }, `Notification envoyée à ${users.length} utilisateurs`))
  })
}
