// services/exam-service/src/routes/session.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import {
  successResponse, NotFoundError, ForbiddenError, AppError,
  requireRole
} from '@acadix/utils'
import { examTimer, answerDraft, activeExamSessions } from '../lib/redis'

const prisma = new PrismaClient()

export async function sessionRoutes(app: FastifyInstance) {

  /**
   * POST /sessions/start
   * Démarre une session d'examen pour l'étudiant connecté.
   */
  app.post('/start', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'STUDENT')

    const { exam_id } = z.object({ exam_id: z.string().uuid() }).parse(request.body)

    const exam = await prisma.exam.findUnique({
      where: { id: exam_id },
      include: { questions: { include: { options: { select: { id: true, text: true, order: true } } }, orderBy: { order: 'asc' } } },
    })
    if (!exam) throw new NotFoundError('Examen', exam_id)

    const now = new Date()
    if (now < exam.opens_at) {
      throw new AppError(`L'examen n'est pas encore ouvert. Ouverture le ${exam.opens_at.toLocaleString('fr-FR')}`, 400, 'EXAM_NOT_OPEN')
    }
    if (now > exam.closes_at) {
      throw new AppError('L\'examen est terminé', 400, 'EXAM_CLOSED')
    }

    // Vérifier si une session existe déjà
    let session = await prisma.examSession.findUnique({
      where: { exam_id_student_id: { exam_id, student_id: tenant.user_id } },
    })

    if (session?.status === 'SUBMITTED' || session?.status === 'AUTO_SUBMITTED') {
      throw new AppError('Vous avez déjà soumis cet examen', 400, 'ALREADY_SUBMITTED')
    }

    if (session?.status === 'SUSPENDED') {
      throw new AppError('Votre session a été suspendue. Contactez votre professeur.', 403, 'SESSION_SUSPENDED')
    }

    // Créer ou reprendre la session
    if (!session) {
      session = await prisma.examSession.create({
        data: {
          exam_id,
          student_id: tenant.user_id,
          status: 'IN_PROGRESS',
          started_at: now,
          ip_address: request.ip,
          user_agent: request.headers['user-agent'],
        },
      })
    } else if (session.status === 'NOT_STARTED') {
      session = await prisma.examSession.update({
        where: { id: session.id },
        data: { status: 'IN_PROGRESS', started_at: now },
      })
    }

    // Démarrer / récupérer le timer
    let endTimestamp: number
    const remaining = await examTimer.getRemaining(session.id)

    if (remaining === 0 && session.status === 'IN_PROGRESS') {
      // Timer pas encore démarré pour cette session
      endTimestamp = await examTimer.start(session.id, exam.duration_min)
    } else {
      endTimestamp = Date.now() + remaining * 1000
    }

    // Récupérer les brouillons sauvegardés
    const drafts = await answerDraft.get(session.id)

    // Mélanger les questions si configuré
    let questions = exam.questions
    if (exam.shuffle_questions) {
      questions = [...questions].sort(() => Math.random() - 0.5)
    }

    return reply.send(successResponse({
      session: {
        id: session.id,
        status: session.status,
        started_at: session.started_at,
        end_timestamp: endTimestamp,
        remaining_seconds: Math.floor((endTimestamp - Date.now()) / 1000),
      },
      exam: {
        id: exam.id,
        title: exam.title,
        type: exam.type,
        instructions: exam.instructions,
        total_points: exam.total_points,
        duration_min: exam.duration_min,
        proctoring_enabled: exam.proctoring_enabled,
        questions: questions.map(q => ({
          id: q.id,
          text: q.text,
          type: q.type,
          points: q.points,
          order: q.order,
          options: q.options,
        })),
      },
      saved_answers: drafts,
    }))
  })

  /**
   * PUT /sessions/:id/answers
   * Sauvegarde les réponses (auto-save toutes les 30s).
   */
  app.put('/:id/answers', async (request, reply) => {
    const tenant = (request as any).tenant
    const { id } = request.params as { id: string }

    const session = await prisma.examSession.findUnique({ where: { id } })
    if (!session) throw new NotFoundError('Session', id)
    if (session.student_id !== tenant.user_id) throw new ForbiddenError()
    if (session.status === 'SUBMITTED' || session.status === 'AUTO_SUBMITTED') {
      throw new AppError('Session déjà soumise', 400, 'ALREADY_SUBMITTED')
    }

    // Vérifier que le timer n'est pas expiré
    const remaining = await examTimer.getRemaining(id)
    if (remaining === 0) {
      // Auto-soumettre
      await autoSubmitSession(id, tenant.user_id)
      return reply.send(successResponse(null, 'Temps écoulé — session auto-soumise'))
    }

    const { answers } = z.object({
      answers: z.record(z.object({
        content: z.string().optional(),
        option_ids: z.array(z.string()).optional(),
      })),
    }).parse(request.body)

    // Sauvegarder en Redis (draft)
    await answerDraft.save(id, answers)

    // Upsert en DB pour chaque réponse
    await Promise.all(
      Object.entries(answers).map(([question_id, answer]) =>
        prisma.answer.upsert({
          where: { session_id_question_id: { session_id: id, question_id } },
          update: {
            content: answer.content,
            option_ids: answer.option_ids ?? [],
          },
          create: {
            session_id: id,
            question_id,
            content: answer.content,
            option_ids: answer.option_ids ?? [],
          },
        })
      )
    )

    return reply.send(successResponse({ saved_at: new Date().toISOString() }))
  })

  /**
   * POST /sessions/:id/submit
   * Soumission manuelle de l'examen.
   */
  app.post('/:id/submit', async (request, reply) => {
    const tenant = (request as any).tenant
    const { id } = request.params as { id: string }

    const session = await prisma.examSession.findUnique({
      where: { id },
      include: {
        exam: { include: { questions: { include: { options: true } } } },
        answers: true,
      },
    })
    if (!session) throw new NotFoundError('Session', id)
    if (session.student_id !== tenant.user_id) throw new ForbiddenError()

    if (session.status === 'SUBMITTED' || session.status === 'AUTO_SUBMITTED') {
      throw new AppError('Session déjà soumise', 400, 'ALREADY_SUBMITTED')
    }

    const score = await submitAndGrade(session)

    return reply.send(successResponse({
      session_id: id,
      submitted_at: new Date().toISOString(),
      score: session.exam.show_results_immediately ? score : null,
      message: session.exam.show_results_immediately
        ? `Examen soumis. Votre note : ${score}/${session.exam.total_points}`
        : 'Examen soumis avec succès. Les résultats seront publiés après correction.',
    }))
  })

  /**
   * GET /sessions/my — sessions de l'étudiant connecté
   */
  app.get('/my', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'STUDENT')

    const sessions = await prisma.examSession.findMany({
      where: { student_id: tenant.user_id },
      include: {
        exam: {
          select: { id: true, title: true, opens_at: true, closes_at: true, total_points: true, subject: { select: { name: true } } },
        },
      },
      orderBy: { exam: { opens_at: 'desc' } },
    })
    return reply.send(successResponse(sessions))
  })

  /**
   * GET /sessions/:id — détail d'une session (prof/admin)
   */
  app.get('/:id', async (request, reply) => {
    const tenant = (request as any).tenant
    const { id } = request.params as { id: string }

    const session = await prisma.examSession.findUnique({
      where: { id },
      include: {
        exam: { include: { questions: { include: { options: true }, orderBy: { order: 'asc' } } } },
        student: { select: { id: true, first_name: true, last_name: true, email: true } },
        answers: true,
        proctoring_logs: { orderBy: { occurred_at: 'asc' } },
      },
    })
    if (!session) throw new NotFoundError('Session', id)

    // Étudiants peuvent voir leur propre session
    if (tenant.user_role === 'STUDENT' && session.student_id !== tenant.user_id) {
      throw new ForbiddenError()
    }

    return reply.send(successResponse(session))
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

async function autoSubmitSession(sessionId: string, studentId: string): Promise<void> {
  const session = await prisma.examSession.findUnique({
    where: { id: sessionId },
    include: { exam: { include: { questions: { include: { options: true } } } }, answers: true },
  })
  if (!session || session.status === 'SUBMITTED' || session.status === 'AUTO_SUBMITTED') return

  await submitAndGrade(session, true)
  await examTimer.cancel(sessionId)
}

// Types de questions auto-corrigées (choix unique ou multiple)
const AUTO_GRADED_TYPES = ['MCQ', 'QCM', 'TRUE_FALSE', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE']

// Types de questions nécessitant correction manuelle
const MANUAL_GRADED_TYPES = ['OPEN', 'OPEN_QUESTION', 'ESSAY', 'ORAL', 'FILE_UPLOAD']

async function submitAndGrade(session: any, autoSubmit = false): Promise<number> {
  let autoScore     = 0
  let hasManualQ    = false
  let manualPoints  = 0  // Points max des questions manuelles

  const gradedAnswers = await Promise.all(
    session.answers.map(async (answer: any) => {
      const question = session.exam.questions.find((q: any) => q.id === answer.question_id)
      if (!question) return answer

      const qType = (question.type ?? '').toUpperCase()

      // ── Questions auto-corrigées (QCM / Vrai-Faux) ────────────────────────
      if (AUTO_GRADED_TYPES.includes(qType)) {
        const correctOptions = question.options
          .filter((o: any) => o.is_correct)
          .map((o: any) => o.id)
          .sort()
        const selectedOptions = [...(answer.option_ids ?? [])].sort()
        const isCorrect = JSON.stringify(correctOptions) === JSON.stringify(selectedOptions)
        const pointsEarned = isCorrect ? question.points : 0

        autoScore += pointsEarned

        await prisma.answer.update({
          where: { id: answer.id },
          data: { points_earned: pointsEarned, auto_graded: true },
        })

        return { ...answer, points_earned: pointsEarned, auto_graded: true }
      }

      // ── Questions ouvertes / orales — correction manuelle requise ──────────
      if (MANUAL_GRADED_TYPES.includes(qType) || answer.content?.length > 0) {
        hasManualQ   = true
        manualPoints += question.points

        // Marquer comme "à corriger" sans toucher points_earned (reste null)
        await prisma.answer.update({
          where: { id: answer.id },
          data: {
            auto_graded:     false,
            points_earned:   null,   // null = en attente de correction
            teacher_comment: null,
          },
        })
        return { ...answer, points_earned: null, auto_graded: false }
      }

      // Question sans réponse
      await prisma.answer.update({
        where: { id: answer.id },
        data: { points_earned: 0, auto_graded: true },
      })
      return { ...answer, points_earned: 0, auto_graded: true }
    })
  )

  // Le score final = score auto uniquement
  // Si des questions manuelles existent, le score reste partiel jusqu'à correction
  const finalScore = autoScore

  // Statut : si questions manuelles → SUBMITTED (attente correction prof)
  //          sinon → SUBMITTED ou AUTO_SUBMITTED selon le contexte
  await prisma.examSession.update({
    where: { id: session.id },
    data: {
      status:       autoSubmit ? 'AUTO_SUBMITTED' : 'SUBMITTED',
      submitted_at: new Date(),
      score:        finalScore,
    },
  })

  await answerDraft.del(session.id)
  await activeExamSessions.remove(session.exam_id, session.id)

  return finalScore
}

// ─────────────────────────────────────────────────────────────────────────────
// Route correction manuelle — prof note une réponse ouverte
// ─────────────────────────────────────────────────────────────────────────────

export async function registerManualGradingRoute(app: any) {
  const { PrismaClient } = await import('@prisma/client')
  const p = new PrismaClient()

  app.patch('/sessions/:sessionId/answers/:answerId/grade', async (request: any, reply: any) => {
    const tenant = request.tenant
    if (!['TEACHER', 'SCHOOL_ADMIN', 'SCHOOL_DIRECTOR', 'SUPER_ADMIN'].includes(tenant.user_role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }

    const { sessionId, answerId } = request.params
    const { points_earned, teacher_comment } = request.body ?? {}

    if (points_earned === undefined || typeof points_earned !== 'number') {
      return reply.status(400).send({ success: false, error: { message: 'points_earned requis (number)' } })
    }

    const answer = await p.answer.findUnique({
      where: { id: answerId },
      include: { question: true },
    })
    if (!answer || answer.session_id !== sessionId) {
      return reply.status(404).send({ success: false, error: { message: 'Réponse introuvable' } })
    }
    if (points_earned < 0 || points_earned > answer.question.points) {
      return reply.status(400).send({
        success: false,
        error: { message: `points_earned doit être entre 0 et ${answer.question.points}` },
      })
    }

    const updated = await p.answer.update({
      where: { id: answerId },
      data: { points_earned, teacher_comment: teacher_comment ?? null, graded_at: new Date() },
    })

    // Recalculer le score total de la session
    const allAnswers = await p.answer.findMany({ where: { session_id: sessionId } })
    const newScore = allAnswers.reduce((s, a) => s + (a.points_earned ?? 0), 0)
    await p.examSession.update({ where: { id: sessionId }, data: { score: newScore } })

    return reply.send({ success: true, data: updated })
  })
}
