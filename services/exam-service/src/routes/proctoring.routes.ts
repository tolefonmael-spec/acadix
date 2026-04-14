// services/exam-service/src/routes/proctoring.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { successResponse, NotFoundError, ForbiddenError, requireRole } from '@acadix/utils'
import { proctoringCounter } from '../lib/redis'

const prisma = new PrismaClient()

export async function proctoringRoutes(app: FastifyInstance) {

  /**
   * GET /proctoring/session/:id/summary
   * Résumé des événements de surveillance d'une session.
   */
  app.get('/session/:id/summary', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER')

    const { id } = request.params as { id: string }

    const [logs, redisCounts] = await Promise.all([
      prisma.proctoringLog.findMany({
        where: { session_id: id },
        orderBy: { occurred_at: 'asc' },
      }),
      proctoringCounter.getAll(id),
    ])

    // Regrouper par type
    const byType = logs.reduce((acc: Record<string, number>, log) => {
      acc[log.event_type] = (acc[log.event_type] ?? 0) + 1
      return acc
    }, {})

    const total = logs.length

    let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW'
    if (total >= 6) riskLevel = 'CRITICAL'
    else if (total >= 4) riskLevel = 'HIGH'
    else if (total >= 2) riskLevel = 'MEDIUM'

    return reply.send(successResponse({
      session_id: id,
      total_events: total,
      by_type: byType,
      risk_level: riskLevel,
      timeline: logs,
    }))
  })

  /**
   * GET /proctoring/exam/:id/live
   * Vue en temps réel pour le professeur (snapshot, sans WebSocket)
   */
  app.get('/exam/:id/live', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER')

    const { id } = request.params as { id: string }

    const sessions = await prisma.examSession.findMany({
      where: { exam_id: id },
      include: {
        student: { select: { id: true, first_name: true, last_name: true } },
        _count: { select: { answers: true, proctoring_logs: true } },
      },
    })

    const enriched = await Promise.all(
      sessions.map(async (s) => {
        const [remaining, riskTotal] = await Promise.all([
          s.status === 'IN_PROGRESS' ? proctoringCounter.getTotal(s.id).catch(() => 0) : Promise.resolve(0),
          proctoringCounter.getTotal(s.id).catch(() => 0),
        ])
        return {
          ...s,
          risk_events: riskTotal,
          risk_level: riskTotal >= 6 ? 'CRITICAL' : riskTotal >= 4 ? 'HIGH' : riskTotal >= 2 ? 'MEDIUM' : 'LOW',
        }
      })
    )

    return reply.send(successResponse({
      exam_id: id,
      total_sessions: sessions.length,
      in_progress: sessions.filter(s => s.status === 'IN_PROGRESS').length,
      submitted: sessions.filter(s => ['SUBMITTED', 'AUTO_SUBMITTED'].includes(s.status)).length,
      suspended: sessions.filter(s => s.status === 'SUSPENDED').length,
      sessions: enriched,
    }))
  })

  /**
   * POST /proctoring/session/:id/action
   * Action manuelle du prof sur une session (warn, suspend, reinstate)
   */
  app.post('/session/:id/action', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER')

    const { id } = request.params as { id: string }
    const { action, reason } = z.object({
      action: z.enum(['warn', 'suspend', 'reinstate']),
      reason: z.string().optional(),
    }).parse(request.body)

    const session = await prisma.examSession.findUnique({ where: { id } })
    if (!session) throw new NotFoundError('Session', id)

    let newStatus = session.status
    if (action === 'suspend') newStatus = 'SUSPENDED'
    if (action === 'reinstate') newStatus = 'IN_PROGRESS'

    const updated = await prisma.examSession.update({
      where: { id },
      data: { status: newStatus },
    })

    if (action === 'warn') {
      // Log un avertissement manuel
      await prisma.proctoringLog.create({
        data: {
          session_id: id,
          event_type: 'SUSPICIOUS_ACTIVITY',
          metadata: { source: 'teacher_manual', reason },
        },
      })
    }

    return reply.send(successResponse(updated, `Action '${action}' appliquée`))
  })
}
