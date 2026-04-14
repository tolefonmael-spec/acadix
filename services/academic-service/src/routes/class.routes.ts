import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse, NotFoundError, ForbiddenError } from '@acadix/utils'

const prisma = new PrismaClient()

const classSchema = z.object({
  name:             z.string().min(1),
  level:            z.string().min(1),
  track:            z.string().optional(),
  max_students:     z.number().int().positive().default(40),
  academic_year_id: z.string().uuid(),
})

export async function classRoutes(app: FastifyInstance) {

  app.get('/', async (request, reply) => {
    const auth = getAuth(request)
    const query = request.query as any
    const school_id = auth?.role === 'SUPER_ADMIN' ? undefined : auth?.school_id ?? undefined

    const classes = await prisma.class.findMany({
      where: { ...(school_id && { school_id }) },
      include: {
        _count: { select: { enrollments: true } },
        academic_year: { select: { name: true } },
      },
      orderBy: [{ level: 'asc' }, { name: 'asc' }],
    })
    return reply.send(successResponse(classes))
  })

  app.get('/:id', async (request, reply) => {
    const auth = getAuth(request)
    const { id } = request.params as { id: string }
    const cls = await prisma.class.findUnique({
      where: { id },
      include: {
        enrollments: { include: { student: { select: { id: true, first_name: true, last_name: true, email: true } } } },
        class_subjects: { include: { subject: true } },
        academic_year: true,
      },
    })
    if (!cls) throw new NotFoundError('Classe', id)
    if (auth && auth.role !== 'SUPER_ADMIN' && cls.school_id !== auth.school_id) throw new ForbiddenError()
    return reply.send(successResponse(cls))
  })

  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })
    if (!['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const body = classSchema.parse(request.body)
    const cls = await prisma.class.create({
      data: { ...body, school_id: auth.school_id! },
    })
    return reply.status(201).send(successResponse(cls, 'Classe créée'))
  })

  app.patch('/:id', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })
    const { id } = request.params as { id: string }
    const cls = await prisma.class.findUnique({ where: { id } })
    if (!cls) throw new NotFoundError('Classe', id)
    if (auth.role !== 'SUPER_ADMIN' && cls.school_id !== auth.school_id) throw new ForbiddenError()
    const body = classSchema.partial().parse(request.body)
    const updated = await prisma.class.update({ where: { id }, data: body })
    return reply.send(successResponse(updated))
  })

  app.delete('/:id', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SUPER_ADMIN', 'SCHOOL_DIRECTOR'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const { id } = request.params as { id: string }
    await prisma.class.delete({ where: { id } })
    return reply.send(successResponse(null, 'Classe supprimée'))
  })
}
