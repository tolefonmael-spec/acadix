// services/assignment-service/src/routes/submission.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { GetObjectCommand } from '@aws-sdk/client-s3'
import {
  successResponse, NotFoundError, ForbiddenError, AppError,
  requireRole
} from '@acadix/utils'
import { v4 as uuidv4 } from 'uuid'

const prisma = new PrismaClient()
const s3 = new S3Client({ region: process.env.AWS_REGION ?? 'af-south-1' })
const S3_BUCKET = process.env.S3_BUCKET ?? 'acadix-files-dev'

export async function submissionRoutes(app: FastifyInstance) {

  /**
   * POST /submissions — déposer un rendu (avec fichier multipart ou contenu texte)
   */
  app.post('/', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'STUDENT')

    let assignment_id: string
    let content: string | undefined
    let file_url: string | undefined

    const contentType = request.headers['content-type'] ?? ''

    if (contentType.includes('multipart/form-data')) {
      // Traitement fichier
      const parts = request.parts()
      let fileKey: string | undefined
      const fields: Record<string, string> = {}

      for await (const part of parts) {
        if (part.type === 'file') {
          const ext = part.filename?.split('.').pop() ?? 'bin'
          const allowedExts = ['pdf', 'doc', 'docx', 'txt', 'png', 'jpg', 'jpeg', 'zip']
          if (!allowedExts.includes(ext.toLowerCase())) {
            throw new AppError(`Type de fichier non autorisé: .${ext}`, 400)
          }

          fileKey = `${tenant.school_id}/submissions/${fields.assignment_id ?? 'unknown'}/${tenant.user_id}-${uuidv4()}.${ext}`
          const chunks: Buffer[] = []
          for await (const chunk of part.file) chunks.push(chunk)
          const buffer = Buffer.concat(chunks)

          await s3.send(new PutObjectCommand({
            Bucket: S3_BUCKET,
            Key: fileKey,
            Body: buffer,
            ContentType: part.mimetype,
            ServerSideEncryption: 'AES256',
          }))
          file_url = `https://${S3_BUCKET}.s3.amazonaws.com/${fileKey}`
        } else {
          fields[(part as any).fieldname] = (part as any).value
        }
      }
      assignment_id = fields.assignment_id
      content = fields.content
    } else {
      // JSON body
      const body = z.object({
        assignment_id: z.string().uuid(),
        content: z.string().optional(),
      }).parse(request.body)
      assignment_id = body.assignment_id
      content = body.content
    }

    if (!assignment_id) throw new AppError('assignment_id requis', 400)

    const assignment = await prisma.assignment.findUnique({ where: { id: assignment_id } })
    if (!assignment) throw new NotFoundError('Devoir', assignment_id)

    // Vérifier le délai
    const now = new Date()
    const isLate = now > assignment.due_date
    if (isLate && !assignment.allow_late) {
      throw new AppError('La date limite de rendu est dépassée', 400, 'DEADLINE_PASSED')
    }

    const submission = await prisma.submission.upsert({
      where: { assignment_id_student_id: { assignment_id, student_id: tenant.user_id } },
      update: { content, file_url, submitted_at: now, is_late: isLate, status: 'SUBMITTED' },
      create: {
        assignment_id,
        student_id: tenant.user_id,
        content,
        file_url,
        submitted_at: now,
        is_late: isLate,
        status: 'SUBMITTED',
      },
    })

    return reply.status(201).send(successResponse(submission,
      isLate ? 'Rendu enregistré (en retard)' : 'Rendu enregistré avec succès'
    ))
  })

  /**
   * GET /submissions/download/:id — URL présignée pour télécharger un rendu
   */
  app.get('/download/:id', async (request, reply) => {
    const tenant = (request as any).tenant
    const { id } = request.params as { id: string }

    const submission = await prisma.submission.findUnique({ where: { id } })
    if (!submission) throw new NotFoundError('Rendu', id)

    if (tenant.user_role === 'STUDENT' && submission.student_id !== tenant.user_id) {
      throw new ForbiddenError()
    }

    if (!submission.file_url) {
      throw new NotFoundError('Fichier du rendu')
    }

    // Extraire la clé S3 depuis l'URL
    const key = submission.file_url.split('.amazonaws.com/')[1] ?? submission.file_url.split(`${S3_BUCKET}/`)[1]

    const signedUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }),
      { expiresIn: 900 } // 15 min
    )

    return reply.send(successResponse({ download_url: signedUrl, expires_in: 900 }))
  })

  /**
   * PATCH /submissions/:id/grade — noter un rendu (prof)
   */
  app.patch('/:id/grade', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER')

    const { id } = request.params as { id: string }
    const body = z.object({
      value: z.number().min(0).max(20),
      comment: z.string().max(500).optional(),
    }).parse(request.body)

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: { assignment: true },
    })
    if (!submission) throw new NotFoundError('Rendu', id)

    // Créer ou mettre à jour la note
    const grade = await prisma.grade.upsert({
      where: { submission_id: id },
      update: { value: body.value, comment: body.comment, graded_by: tenant.user_id, graded_at: new Date() },
      create: {
        student_id: submission.student_id,
        subject_id: submission.assignment.subject_id,
        submission_id: id,
        value: body.value,
        max_value: submission.assignment.max_score,
        coefficient: 1,
        type: 'HOMEWORK',
        term: query.term ?? new Date().getMonth() < 4 ? 'T2' : new Date().getMonth() < 8 ? 'T3' : 'T1',
        comment: body.comment,
        graded_by: tenant.user_id,
      },
    })

    await prisma.submission.update({ where: { id }, data: { status: 'GRADED' } })

    return reply.send(successResponse(grade, 'Note enregistrée'))
  })

  /**
   * GET /submissions/assignment/:assignment_id — tous les rendus d'un devoir
   */
  app.get('/assignment/:assignment_id', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER')

    const { assignment_id } = request.params as { assignment_id: string }

    const submissions = await prisma.submission.findMany({
      where: { assignment_id },
      include: {
        student: { select: { id: true, first_name: true, last_name: true, email: true } },
        grade: true,
      },
      orderBy: { submitted_at: 'asc' },
    })

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignment_id },
      select: { title: true, due_date: true, max_score: true, _count: true },
    })

    return reply.send(successResponse({
      assignment,
      submissions,
      stats: {
        total: submissions.length,
        on_time: submissions.filter(s => !s.is_late).length,
        late: submissions.filter(s => s.is_late).length,
        graded: submissions.filter(s => s.status === 'GRADED').length,
        pending: submissions.filter(s => s.status === 'SUBMITTED').length,
      },
    }))
  })
}
