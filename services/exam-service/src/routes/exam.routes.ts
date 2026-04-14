import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse, NotFoundError, ForbiddenError } from '@acadix/utils'

const prisma = new PrismaClient()

export async function examRoutes(app: FastifyInstance) {

  // GET / — liste des examens de l'école
  app.get('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const query = request.query as any
    const limit = parseInt(query.limit ?? '20')

    const where: any = {}
    // Toujours filtrer par school_id — un utilisateur ne voit que les examens de son école
    if (auth.school_id) where.subject = { school_id: auth.school_id }
    // Un prof ne voit que ses propres examens
    if (auth.role === 'TEACHER') where.teacher_id = auth.user_id

    const exams = await prisma.exam.findMany({
      where,
      take: limit,
      orderBy: { opens_at: 'asc' },
      include: {
        subject: { select: { id: true, name: true } },
        _count: { select: { sessions: true, questions: true } },
      },
    })
    return reply.send(successResponse({ data: exams, total: exams.length }))
  })

  // GET /:id — détail d'un examen
  app.get('/:id', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const { id } = request.params as { id: string }
    const exam = await prisma.exam.findUnique({
      where: { id },
      include: {
        questions: { include: { options: true }, orderBy: { order: 'asc' } },
        subject: true,
      },
    })
    if (!exam) throw new NotFoundError('Examen', id)

    // Vérifier que l'examen appartient à l'école de l'utilisateur
    if (auth.role !== 'SUPER_ADMIN' && exam.subject.school_id !== auth.school_id) {
      throw new ForbiddenError()
    }

    // Un étudiant ne voit pas les réponses correctes avant soumission
    if (auth.role === 'STUDENT') {
      const safeExam = {
        ...exam,
        questions: exam.questions.map(q => ({
          ...q,
          options: q.options.map(({ is_correct: _, ...opt }) => opt),
        })),
      }
      return reply.send(successResponse(safeExam))
    }

    return reply.send(successResponse(exam))
  })

  // POST / — créer un examen
  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'TEACHER'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }

    const body = z.object({
      subject_id:         z.string().uuid(),
      class_id:           z.string().uuid().optional(),
      title:              z.string().min(3),
      type:               z.enum(['QCM', 'OPEN_QUESTIONS', 'MIXED', 'ORAL']),
      duration_min:       z.number().int().positive(),
      opens_at:           z.string(),
      closes_at:          z.string(),
      instructions:       z.string().optional(),
      total_points:       z.number().default(20),
      proctoring_enabled: z.boolean().default(true),
    }).parse(request.body)

    // Vérifier que la matière appartient à l'école de l'utilisateur
    const subject = await prisma.subject.findUnique({ where: { id: body.subject_id } })
    if (!subject) throw new NotFoundError('Matière', body.subject_id)
    if (auth.role !== 'SUPER_ADMIN' && subject.school_id !== auth.school_id) {
      throw new ForbiddenError()
    }

    const exam = await prisma.exam.create({
      data: {
        ...body,
        opens_at:   new Date(body.opens_at),
        closes_at:  new Date(body.closes_at),
        teacher_id: auth.user_id,
      },
    })
    return reply.status(201).send(successResponse(exam, 'Examen créé'))
  })

  // DELETE /:id — supprimer un examen
  app.delete('/:id', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const { id } = request.params as { id: string }

    // Charger l'examen avec sa matière pour vérifier l'école
    const exam = await prisma.exam.findUnique({
      where: { id },
      include: { subject: { select: { school_id: true } } },
    })
    if (!exam) throw new NotFoundError('Examen', id)

    // Isolation multi-tenant : seul le SUPER_ADMIN peut supprimer hors de son école
    if (auth.role !== 'SUPER_ADMIN' && exam.subject.school_id !== auth.school_id) {
      throw new ForbiddenError()
    }

    // Un prof ne peut supprimer que ses propres examens
    if (auth.role === 'TEACHER' && exam.teacher_id !== auth.user_id) {
      throw new ForbiddenError()
    }

    await prisma.exam.delete({ where: { id } })
    return reply.send(successResponse(null, 'Examen supprimé'))
  })
}
