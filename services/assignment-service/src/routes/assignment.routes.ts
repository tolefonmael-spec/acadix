import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse, NotFoundError } from '@acadix/utils'

const prisma = new PrismaClient()

export async function assignmentRoutes(app: FastifyInstance) {

  app.get('/', async (request, reply) => {
    const auth = getAuth(request)
    const query = request.query as any
    const limit = parseInt(query.limit ?? '20')

    const where: any = {}
    if (auth?.role === 'TEACHER') where.teacher_id = auth.user_id
    if (auth?.role === 'STUDENT') {
      const enrollments = await prisma.enrollment.findMany({
        where: { student_id: auth.user_id },
        select: { class_id: true },
      })
      where.class_id = { in: enrollments.map(e => e.class_id) }
    }

    const assignments = await prisma.assignment.findMany({
      where,
      take: limit,
      orderBy: { due_date: 'asc' },
      include: { subject: { select: { id: true, name: true } } },
    })
    return reply.send(successResponse({ data: assignments, total: assignments.length }))
  })

  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const assignment = await prisma.assignment.findUnique({
      where: { id },
      include: { subject: true, submissions: true },
    })
    if (!assignment) throw new NotFoundError('Devoir', id)
    return reply.send(successResponse(assignment))
  })

  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'TEACHER'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const body = z.object({
      subject_id:  z.string().uuid(),
      class_id:    z.string().uuid().optional(),
      title:       z.string().min(3),
      description: z.string().optional(),
      type:        z.enum(['HOMEWORK', 'PROJECT', 'EXPOSE', 'PRACTICAL']).default('HOMEWORK'),
      due_date:    z.string(),
      max_score:   z.number().default(20),
    }).parse(request.body)

    const assignment = await prisma.assignment.create({
      data: { ...body, due_date: new Date(body.due_date), teacher_id: auth.user_id },
    })
    return reply.status(201).send(successResponse(assignment, 'Devoir créé'))
  })
}
