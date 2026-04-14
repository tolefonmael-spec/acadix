import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse, NotFoundError } from '@acadix/utils'

const prisma = new PrismaClient()

export async function enrollmentRoutes(app: FastifyInstance) {

  app.get('/', async (request, reply) => {
    const auth = getAuth(request)
    const query = request.query as any
    const enrollments = await prisma.enrollment.findMany({
      where: { ...(query.class_id && { class_id: query.class_id }) },
      include: {
        student: { select: { id: true, first_name: true, last_name: true, email: true } },
        class: { select: { id: true, name: true, level: true } },
      },
    })
    return reply.send(successResponse(enrollments))
  })

  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const body = z.object({
      student_id:     z.string().uuid(),
      class_id:       z.string().uuid(),
      student_number: z.string().optional(),
    }).parse(request.body)

    const enrollment = await prisma.enrollment.upsert({
      where: { student_id_class_id: { student_id: body.student_id, class_id: body.class_id } },
      update: {},
      create: body,
    })
    return reply.status(201).send(successResponse(enrollment, 'Élève inscrit'))
  })

  app.delete('/:id', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const { id } = request.params as { id: string }
    await prisma.enrollment.delete({ where: { id } })
    return reply.send(successResponse(null, 'Inscription supprimée'))
  })
}
