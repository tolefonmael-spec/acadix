import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse, NotFoundError, ForbiddenError, ConflictError } from '@acadix/utils'

const prisma = new PrismaClient()

const createSchema = z.object({
  name:     z.string().min(3),
  subdomain: z.string().min(3).regex(/^[a-z0-9-]+$/),
  address:  z.string().optional(),
  city:     z.string().optional(),
  email:    z.string().email().optional(),
  phone:    z.string().optional(),
})

export async function schoolRoutes(app: FastifyInstance) {

  /** GET /schools/:id/stats — statistiques de l'école */
  app.get('/:id/stats', async (request, reply) => {
    const { id } = request.params as { id: string }

    // status: 'ACTIVE' remplace l'ancien champ 'active: true'
    const [students, teachers, classes, exams] = await Promise.all([
      prisma.user.count({ where: { school_id: id, role: 'STUDENT',  status: 'ACTIVE' } }),
      prisma.user.count({ where: { school_id: id, role: 'TEACHER',  status: 'ACTIVE' } }),
      prisma.class.count({ where: { school_id: id } }),
      prisma.exam.count({ where: { subject: { school_id: id } } }),
    ])

    return reply.send(successResponse({
      total_students: students,
      total_teachers: teachers,
      total_classes:  classes,
      active_exams:   exams,
    }))
  })

  /** GET /schools/:id */
  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const school = await prisma.school.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true, classes: true } },
        academic_years: { where: { is_current: true }, take: 1 },
      },
    })
    if (!school) throw new NotFoundError('École', id)
    return reply.send(successResponse(school))
  })

  /** POST /schools — public pour le register initial */
  app.post('/', async (request, reply) => {
    const body = createSchema.parse(request.body)
    const existing = await prisma.school.findUnique({ where: { subdomain: body.subdomain } })
    if (existing) throw new ConflictError(`Sous-domaine '${body.subdomain}' déjà utilisé`)
    const school = await prisma.school.create({
      data: { ...body, director_name: '' },
    })
    return reply.status(201).send(successResponse(school))
  })

  /** PATCH /schools/:id */
  app.patch('/:id', async (request, reply) => {
    const auth = getAuth(request)
    const { id } = request.params as { id: string }
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })
    if (auth.role !== 'SUPER_ADMIN' && auth.school_id !== id) throw new ForbiddenError()
    const body = createSchema.partial().parse(request.body)
    const school = await prisma.school.update({ where: { id }, data: body })
    return reply.send(successResponse(school))
  })
}
