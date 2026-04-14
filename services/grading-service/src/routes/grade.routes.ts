import 'dotenv/config'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getAuth } from '../lib/auth'
import { successResponse, NotFoundError, ForbiddenError } from '@acadix/utils'

const prisma = new PrismaClient()

export async function gradeRoutes(app: FastifyInstance) {

  // GET /student/:studentId — notes d'un étudiant
  app.get('/student/:studentId', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const { studentId } = request.params as { studentId: string }
    const query = request.query as any

    // Un étudiant ne peut consulter que ses propres notes
    if (auth.role === 'STUDENT' && auth.user_id !== studentId) {
      throw new ForbiddenError()
    }

    // Les autres rôles doivent appartenir à la même école que l'étudiant
    if (auth.role !== 'SUPER_ADMIN' && auth.role !== 'STUDENT') {
      const student = await prisma.user.findUnique({ where: { id: studentId } })
      if (!student) throw new NotFoundError('Étudiant', studentId)
      if (student.school_id !== auth.school_id) throw new ForbiddenError()
    }

    const grades = await prisma.grade.findMany({
      where: {
        student_id: studentId,
        ...(query.term && { term: query.term }),
      },
      include: { subject: { select: { id: true, name: true, code: true } } },
      orderBy: { graded_at: 'desc' },
    })
    return reply.send(successResponse(grades))
  })

  // GET /averages/:studentId — moyennes par matière
  app.get('/averages/:studentId', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const { studentId } = request.params as { studentId: string }
    const query = request.query as any

    // Un étudiant ne peut consulter que ses propres moyennes
    if (auth.role === 'STUDENT' && auth.user_id !== studentId) {
      throw new ForbiddenError()
    }

    // Les autres rôles doivent appartenir à la même école
    if (auth.role !== 'SUPER_ADMIN' && auth.role !== 'STUDENT') {
      const student = await prisma.user.findUnique({ where: { id: studentId } })
      if (!student) throw new NotFoundError('Étudiant', studentId)
      if (student.school_id !== auth.school_id) throw new ForbiddenError()
    }

    const grades = await prisma.grade.findMany({
      where: { student_id: studentId, ...(query.term && { term: query.term }) },
      include: { subject: { select: { id: true, name: true, coefficient: true } } },
    })

    const bySubject = new Map<string, { name: string; coef: number; grades: number[] }>()
    grades.forEach(g => {
      const key = g.subject_id
      if (!bySubject.has(key)) {
        bySubject.set(key, {
          name:   (g.subject as any).name,
          coef:   (g.subject as any).coefficient,
          grades: [],
        })
      }
      bySubject.get(key)!.grades.push(g.value)
    })

    let totalWeighted = 0, totalCoef = 0
    const averages: any[] = []
    bySubject.forEach((v, subjectId) => {
      const avg = v.grades.reduce((a, b) => a + b, 0) / v.grades.length
      totalWeighted += avg * v.coef
      totalCoef     += v.coef
      averages.push({
        subject_id:   subjectId,
        subject_name: v.name,
        average:      Math.round(avg * 100) / 100,
        coefficient:  v.coef,
      })
    })

    return reply.send(successResponse({
      student_id:      studentId,
      term:            query.term,
      general_average: totalCoef > 0 ? Math.round((totalWeighted / totalCoef) * 100) / 100 : 0,
      by_subject:      averages,
    }))
  })

  // POST / — ajouter une note
  app.post('/', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth || !['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'TEACHER'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }

    const body = z.object({
      student_id:  z.string().uuid(),
      subject_id:  z.string().uuid(),
      value:       z.number().min(0).max(20),
      max_value:   z.number().default(20),
      coefficient: z.number().default(1),
      type:        z.enum(['HOMEWORK', 'QUIZ', 'MIDTERM', 'FINAL', 'PROJECT', 'PARTICIPATION']),
      term:        z.string(),
      comment:     z.string().optional(),
    }).parse(request.body)

    // Vérifier que l'étudiant et la matière appartiennent à la même école
    if (auth.role !== 'SUPER_ADMIN') {
      const [student, subject] = await Promise.all([
        prisma.user.findUnique({ where: { id: body.student_id } }),
        prisma.subject.findUnique({ where: { id: body.subject_id } }),
      ])
      if (!student) throw new NotFoundError('Étudiant', body.student_id)
      if (!subject) throw new NotFoundError('Matière', body.subject_id)
      if (student.school_id !== auth.school_id) throw new ForbiddenError()
      if (subject.school_id !== auth.school_id) throw new ForbiddenError()
    }

    const grade = await prisma.grade.create({
      data: { ...body, graded_by: auth.user_id },
    })
    return reply.status(201).send(successResponse(grade, 'Note ajoutée'))
  })

  // GET /class/:classId — toutes les notes d'une classe (pour génération bulletins)
  app.get('/class/:classId', async (request, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })
    if (!['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'TEACHER'].includes(auth.role)) {
      throw new ForbiddenError()
    }

    const { classId } = request.params as { classId: string }
    const query = request.query as any

    // Vérifier que la classe appartient à l'école
    const classe = await prisma.class.findUnique({ where: { id: classId } })
    if (!classe) throw new NotFoundError('Classe', classId)
    if (auth.role !== 'SUPER_ADMIN' && classe.school_id !== auth.school_id) throw new ForbiddenError()

    const enrollments = await prisma.enrollment.findMany({
      where: { class_id: classId },
      select: { student_id: true },
    })
    const studentIds = enrollments.map(e => e.student_id)

    const grades = await prisma.grade.findMany({
      where: {
        student_id: { in: studentIds },
        ...(query.term && { term: query.term }),
      },
      include: {
        subject: { select: { id: true, name: true, coefficient: true } },
        student: { select: { id: true, first_name: true, last_name: true } },
      },
      orderBy: { graded_at: 'desc' },
    })

    return reply.send(successResponse(grades))
  })
}
