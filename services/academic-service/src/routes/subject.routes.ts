import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse, NotFoundError, ForbiddenError } from '@acadix/utils'

const prisma = new PrismaClient()

const subjectSchema = z.object({
  name:        z.string().min(1),
  code:        z.string().optional(),
  coefficient: z.number().int().positive().default(1),
  description: z.string().optional(),
})

export async function subjectRoutes(app: FastifyInstance) {

  app.get('/', async (request, reply) => {
    const auth = getAuth(request)
    const school_id = auth?.role === 'SUPER_ADMIN' ? undefined : auth?.school_id ?? undefined
    const subjects = await prisma.subject.findMany({
      where: { ...(school_id && { school_id }) },
      orderBy: { name: 'asc' },
    })
    return reply.send(successResponse(subjects))
  })

  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const subject = await prisma.subject.findUnique({ where: { id } })
    if (!subject) throw new NotFoundError('Matière', id)
    return reply.send(successResponse(subject))
  })

  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const body = subjectSchema.parse(request.body)
    const subject = await prisma.subject.create({
      data: { ...body, school_id: auth.school_id! },
    })
    return reply.status(201).send(successResponse(subject, 'Matière créée'))
  })

  app.patch('/:id', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const { id } = request.params as { id: string }
    const body = subjectSchema.partial().parse(request.body)
    const subject = await prisma.subject.update({ where: { id }, data: body })
    return reply.send(successResponse(subject))
  })

  app.delete('/:id', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SUPER_ADMIN', 'SCHOOL_DIRECTOR'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const { id } = request.params as { id: string }
    await prisma.subject.delete({ where: { id } })
    return reply.send(successResponse(null, 'Matière supprimée'))
  })
}
