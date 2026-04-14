// services/grading-service/src/routes/bulletin.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import {
  successResponse, NotFoundError, ForbiddenError,
  requireRole, calculateAverage,
  sendEmail, templateBulletinReady
} from '@acadix/utils'
import { uploadBulletinToS3, generateBulletinPdf } from '../lib/pdf'

const prisma = new PrismaClient()

export async function bulletinRoutes(app: FastifyInstance) {

  /**
   * GET /bulletins — liste des bulletins d'un étudiant ou d'une classe
   */
  app.get('/', async (request, reply) => {
    const tenant = (request as any).tenant
    const query = request.query as any

    const where: any = {
      ...(query.student_id && { student_id: query.student_id }),
      ...(query.class_id && { class_id: query.class_id }),
      ...(query.term && { term: query.term }),
      ...(query.academic_year_id && { academic_year_id: query.academic_year_id }),
    }

    if (tenant.user_role === 'STUDENT') {
      where.student_id = tenant.user_id
    }

    const bulletins = await prisma.bulletin.findMany({
      where,
      orderBy: [{ term: 'asc' }],
    })

    return reply.send(successResponse(bulletins))
  })

  /**
   * GET /bulletins/:id — bulletin individuel
   */
  app.get('/:id', async (request, reply) => {
    const tenant = (request as any).tenant
    const { id } = request.params as { id: string }

    const bulletin = await prisma.bulletin.findUnique({ where: { id } })
    if (!bulletin) throw new NotFoundError('Bulletin', id)

    if (tenant.user_role === 'STUDENT' && bulletin.student_id !== tenant.user_id) {
      throw new ForbiddenError()
    }

    return reply.send(successResponse(bulletin))
  })

  /**
   * POST /bulletins/generate
   * Génère les bulletins PDF pour toute une classe sur une période donnée.
   */
  app.post('/generate', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN')

    const body = z.object({
      class_id: z.string().uuid(),
      academic_year_id: z.string().uuid(),
      term: z.string(),
      principal_comment: z.string().max(1000).optional(),
    }).parse(request.body)

    const cls = await prisma.class.findUnique({
      where: { id: body.class_id },
      include: {
        enrollments: {
          include: {
            student: { select: { id: true, first_name: true, last_name: true, email: true } },
          },
        },
        academic_year: true,
      },
    })
    if (!cls) throw new NotFoundError('Classe', body.class_id)

    const studentIds = cls.enrollments.map(e => e.student_id)

    // Récupérer toutes les notes de la classe pour le trimestre
    const allGrades = await prisma.grade.findMany({
      where: {
        student_id: { in: studentIds },
        term: body.term,
      },
      include: { subject: true },
    })

    // Calculer les moyennes pour le classement
    const studentAverages = cls.enrollments.map(enrollment => {
      const studentGrades = allGrades.filter(g => g.student_id === enrollment.student_id)
      const avg = studentGrades.length > 0
        ? calculateAverage(studentGrades.map(g => ({ value: g.value, coefficient: g.subject.coefficient })))
        : 0
      return { student_id: enrollment.student_id, average: avg }
    })

    const sorted = [...studentAverages].sort((a, b) => b.average - a.average)
    const totalStudents = sorted.length

    // Générer et stocker le bulletin pour chaque étudiant
    const results = await Promise.allSettled(
      cls.enrollments.map(async (enrollment) => {
        const student = enrollment.student
        const studentGrades = allGrades.filter(g => g.student_id === student.id)
        const generalAverage = calculateAverage(
          studentGrades.map(g => ({ value: g.value, coefficient: g.subject.coefficient }))
        )
        const rank = sorted.findIndex(s => s.student_id === student.id) + 1

        // Générer PDF
        const pdfBuffer = await generateBulletinPdf({
          student,
          class: cls,
          term: body.term,
          academic_year: cls.academic_year.name,
          grades: studentGrades,
          general_average: generalAverage,
          rank,
          total_students: totalStudents,
          principal_comment: body.principal_comment,
        })

        // Upload S3
        const pdfKey = `${tenant.school_id}/bulletins/${body.academic_year_id}/${body.term}/${student.id}.pdf`
        const pdfUrl = await uploadBulletinToS3(pdfBuffer, pdfKey)

        // Upsert en DB
        return prisma.bulletin.upsert({
          where: {
            student_id_class_id_term: {
              student_id: student.id,
              class_id: body.class_id,
              term: body.term,
            },
          },
          update: { general_average: generalAverage, rank, total_students: totalStudents, pdf_url: pdfUrl, generated_at: new Date() },
          create: {
            student_id: student.id,
            class_id: body.class_id,
            academic_year_id: body.academic_year_id,
            term: body.term,
            general_average: generalAverage,
            rank,
            total_students: totalStudents,
            principal_comment: body.principal_comment,
            pdf_url: pdfUrl,
          },
        })
      })
    )

    const succeeded = results.filter(r => r.status === 'fulfilled').length
    const failed = results.filter(r => r.status === 'rejected').length

    app.log.info({ class_id: body.class_id, term: body.term, succeeded, failed }, 'Bulletins generated')

    return reply.send(successResponse({
      class_id: body.class_id,
      term: body.term,
      total: cls.enrollments.length,
      succeeded,
      failed,
    }, `${succeeded} bulletins générés`))
  })

  /**
   * POST /bulletins/:id/send-email
   * Envoie le bulletin par email à l'étudiant / parent
   */
  app.post('/:id/send-email', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'SCHOOL_DIRECTOR')

    const { id } = request.params as { id: string }

    // Charger bulletin + étudiant + école + classe
    const bulletin = await prisma.bulletin.findUnique({
      where: { id },
      include: {
        class: {
          include: {
            school:        { select: { name: true } },
            academic_year: { select: { name: true } },
          },
        },
      },
    })
    if (!bulletin) throw new NotFoundError('Bulletin', id)
    if (!bulletin.pdf_url) {
      return reply.status(400).send({
        success: false,
        error: { message: 'PDF non généré — lancez d\'abord la génération des bulletins', code: 'PDF_NOT_GENERATED' },
      })
    }

    // Charger l'étudiant pour avoir son email
    const student = await prisma.user.findUnique({
      where: { id: bulletin.student_id },
      select: { first_name: true, last_name: true, email: true },
    })
    if (!student) throw new NotFoundError('Étudiant', bulletin.student_id)
    if (!student.email) {
      return reply.status(400).send({
        success: false,
        error: { message: 'L\'étudiant n\'a pas d\'adresse email', code: 'NO_EMAIL' },
      })
    }

    const schoolName    = (bulletin.class as any)?.school?.name ?? 'Acadix'
    const academicYear  = (bulletin.class as any)?.academic_year?.name ?? ''
    const studentName   = `${student.first_name} ${student.last_name}`
    const APP_URL       = process.env.APP_URL ?? 'http://localhost:3000'

    const tpl = templateBulletinReady({
      school_name:     schoolName,
      student_name:    studentName,
      term:            bulletin.term,
      academic_year:   academicYear,
      general_average: bulletin.general_average,
      rank:            bulletin.rank ?? 0,
      total_students:  bulletin.total_students ?? 0,
      bulletin_url:    bulletin.pdf_url,
      login_url:       `${APP_URL}/login`,
    })

    await sendEmail({ to: student.email, ...tpl })

    app.log.info({ bulletin_id: id, student_email: student.email }, 'Bulletin email sent')

    return reply.send(successResponse(
      { sent_to: student.email },
      `Bulletin envoyé à ${student.email}`
    ))
  })
}
