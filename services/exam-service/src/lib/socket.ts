// services/exam-service/src/lib/socket.ts
import { Server, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'
import jwt from 'jsonwebtoken'
import { proctoringCounter, activeExamSessions } from './redis'

const prisma = new PrismaClient()
const JWT_SECRET = process.env.JWT_SECRET ?? 'change_me_in_production'

// Seuils d'alerte configurables
const WARN_THRESHOLD  = 2
const ALERT_THRESHOLD = 4
const BLOCK_THRESHOLD = 6

// ─── Types ────────────────────────────────────────────────────────────────────

interface JwtPayload {
  user_id:   string
  email:     string
  role:      string
  school_id: string | null
  permissions: string[]
}

// Données vérifiées attachées au socket après authentification
interface AuthenticatedSocket extends Socket {
  data: {
    user_id:    string
    role:       string
    school_id:  string | null
    session_id: string
    exam_id:    string
  }
}

// ─── Middleware d'authentification WebSocket ──────────────────────────────────
// Exécuté avant chaque connexion — rejette si le JWT est absent ou invalide

function authMiddleware(socket: Socket, next: (err?: Error) => void) {
  try {
    const token = socket.handshake.auth?.token as string | undefined

    if (!token) {
      return next(new Error('AUTH_MISSING: token JWT requis dans handshake.auth.token'))
    }

    const payload = jwt.verify(token, JWT_SECRET) as JwtPayload

    // Rôles autorisés à se connecter au WebSocket d'examen
    if (!['STUDENT', 'TEACHER', 'SCHOOL_ADMIN', 'SCHOOL_DIRECTOR', 'SUPER_ADMIN'].includes(payload.role)) {
      return next(new Error('AUTH_FORBIDDEN: rôle non autorisé'))
    }

    // Pour un étudiant, session_id et exam_id sont obligatoires
    if (payload.role === 'STUDENT') {
      const { session_id, exam_id } = socket.handshake.auth
      if (!session_id || !exam_id) {
        return next(new Error('AUTH_MISSING: session_id et exam_id requis pour un étudiant'))
      }
      socket.data.session_id = session_id
      socket.data.exam_id    = exam_id
    }

    // Pour un prof/admin, exam_id suffit
    if (['TEACHER', 'SCHOOL_ADMIN', 'SCHOOL_DIRECTOR', 'SUPER_ADMIN'].includes(payload.role)) {
      const { exam_id } = socket.handshake.auth
      if (!exam_id) {
        return next(new Error('AUTH_MISSING: exam_id requis'))
      }
      socket.data.exam_id    = exam_id
      socket.data.session_id = ''
    }

    // Stocker les données vérifiées sur le socket (plus de confiance à handshake.auth)
    socket.data.user_id   = payload.user_id
    socket.data.role      = payload.role
    socket.data.school_id = payload.school_id

    next()
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return next(new Error('AUTH_EXPIRED: token expiré, reconnectez-vous'))
    }
    return next(new Error('AUTH_INVALID: token JWT invalide'))
  }
}

// ─── Handlers principaux ──────────────────────────────────────────────────────

export function registerSocketHandlers(io: Server) {

  // Appliquer le middleware d'auth sur toutes les connexions
  io.use(authMiddleware)

  io.on('connection', (socket: Socket) => {
    // À partir d'ici, socket.data contient uniquement des données vérifiées par JWT
    const { user_id, role, session_id, exam_id } = (socket as AuthenticatedSocket).data

    socket.data.log_prefix = `[WS] ${role}:${user_id.slice(0, 8)}`
    console.log(`${socket.data.log_prefix} — connecté (exam=${exam_id})`)

    // ── Étudiant rejoint son examen ───────────────────────────────────────────
    if (role === 'STUDENT' && session_id && exam_id) {

      // Vérifier que la session appartient bien à cet étudiant (protection supplémentaire)
      prisma.examSession.findUnique({ where: { id: session_id } }).then(session => {
        if (!session || session.student_id !== user_id || session.exam_id !== exam_id) {
          console.warn(`${socket.data.log_prefix} — session_id invalide, déconnexion`)
          socket.emit('error', { code: 'SESSION_MISMATCH', message: 'Session invalide' })
          socket.disconnect(true)
          return
        }

        socket.join(`exam:${exam_id}`)
        socket.join(`session:${session_id}`)
        activeExamSessions.add(exam_id, session_id, user_id)

        io.to(`proctor:${exam_id}`).emit('student:connected', {
          session_id,
          student_id: user_id,
          connected_at: new Date().toISOString(),
        })
      }).catch(err => {
        console.error(`${socket.data.log_prefix} — erreur vérification session:`, err)
        socket.disconnect(true)
      })
    }

    // ── Prof rejoint la salle de surveillance ─────────────────────────────────
    if (['TEACHER', 'SCHOOL_ADMIN', 'SCHOOL_DIRECTOR', 'SUPER_ADMIN'].includes(role) && exam_id) {
      socket.join(`proctor:${exam_id}`)

      activeExamSessions.count(exam_id).then(count => {
        socket.emit('exam:active_count', { exam_id, count })
      })
    }

    // ── Événement de surveillance (étudiant uniquement) ───────────────────────
    socket.on('PROCTORING_EVENT', async (payload: {
      type: string
      metadata?: Record<string, unknown>
      timestamp: number
    }) => {
      // Seuls les étudiants peuvent émettre des événements de proctoring
      if (role !== 'STUDENT' || !session_id || !exam_id) return

      // Valider le type d'événement pour éviter les injections en base
      const VALID_EVENT_TYPES = [
        'TAB_SWITCH', 'WINDOW_BLUR', 'FULLSCREEN_EXIT', 'COPY_PASTE',
        'RIGHT_CLICK', 'DEVTOOLS_OPEN', 'MULTIPLE_FACES', 'NO_FACE',
        'SUSPICIOUS_ACTIVITY', 'DISCONNECT', 'RECONNECT',
      ]
      if (!VALID_EVENT_TYPES.includes(payload.type)) {
        console.warn(`${socket.data.log_prefix} — type d'événement inconnu: ${payload.type}`)
        return
      }

      try {
        await prisma.proctoringLog.create({
          data: {
            session_id,
            event_type: payload.type as any,
            occurred_at: new Date(payload.timestamp),
            metadata: payload.metadata ?? {},
          },
        })

        const count = await proctoringCounter.increment(session_id, payload.type)
        const total = await proctoringCounter.getTotal(session_id)

        let riskLevel: 'warn' | 'alert' | 'block' | null = null
        if (total >= BLOCK_THRESHOLD)      riskLevel = 'block'
        else if (total >= ALERT_THRESHOLD) riskLevel = 'alert'
        else if (total >= WARN_THRESHOLD)  riskLevel = 'warn'

        io.to(`proctor:${exam_id}`).emit('proctoring:event', {
          session_id,
          student_id: user_id,
          event_type: payload.type,
          count_for_type: count,
          total_events: total,
          risk_level: riskLevel,
          timestamp: payload.timestamp,
        })

        // Suspension automatique au seuil critique
        if (riskLevel === 'block') {
          await prisma.examSession.update({
            where: { id: session_id },
            data: { status: 'SUSPENDED', warning_count: total },
          })
          socket.emit('session:suspended', {
            reason: 'Trop d\'activités suspectes détectées',
            total_events: total,
          })
          io.to(`proctor:${exam_id}`).emit('session:suspended', {
            session_id,
            student_id: user_id,
            total_events: total,
          })
        } else {
          // Mise à jour warning_count sans changer le statut
          await prisma.examSession.update({
            where: { id: session_id },
            data: { warning_count: total },
          })
        }

      } catch (err) {
        console.error(`${socket.data.log_prefix} — erreur PROCTORING_EVENT:`, err)
      }
    })

    // ── Heartbeat ─────────────────────────────────────────────────────────────
    socket.on('HEARTBEAT', () => {
      socket.emit('HEARTBEAT_ACK', { server_time: Date.now() })
    })

    // ── Déconnexion ───────────────────────────────────────────────────────────
    socket.on('disconnect', (reason) => {
      console.log(`${socket.data.log_prefix} — déconnecté (${reason})`)

      if (role === 'STUDENT' && session_id && exam_id) {
        activeExamSessions.remove(exam_id, session_id)
        io.to(`proctor:${exam_id}`).emit('student:disconnected', {
          session_id,
          student_id: user_id,
          disconnected_at: new Date().toISOString(),
          reason,
        })
      }
    })
  })
}
