// services/auth-service/src/routes/user.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient, UserRole, Permission } from '@prisma/client'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import {
  NotFoundError, ForbiddenError, ConflictError,
  successResponse, parsePagination, buildPaginatedResult,
  sendEmail, templateTeacherInvitation, templateStudentInvitation, templateAdminInvitation
} from '@acadix/utils'

const prisma = new PrismaClient()
const JWT_SECRET = process.env.JWT_SECRET ?? 'change_me_in_production'
const APP_URL = process.env.APP_URL ?? 'http://localhost:3000'

// Décode le JWT et retourne les données utilisateur
function getAuth(request: any) {
  try {
    const auth = request.headers.authorization
    if (!auth?.startsWith('Bearer ')) return null
    return jwt.verify(auth.slice(7), JWT_SECRET) as any
  } catch { return null }
}

// Vérifie qu'un SCHOOL_ADMIN a la permission requise
async function hasPermission(userId: string, permission: Permission): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { staff_role: true },
  })
  if (!user) return false
  if (user.role === 'SCHOOL_DIRECTOR') return true // Directeur a tout
  if (user.role !== 'SCHOOL_ADMIN') return false
  return user.staff_role?.permissions.includes(permission) ?? false
}

// Génère un mot de passe temporaire lisible
function generatePassword(): string {
  const adj = ['Bleu', 'Vert', 'Rouge', 'Noir', 'Grand']
  const noun = ['Lion', 'Aigle', 'Tigre', 'Soleil', 'Mer']
  const num = Math.floor(Math.random() * 900) + 100
  return adj[Math.floor(Math.random() * adj.length)] + noun[Math.floor(Math.random() * noun.length)] + num + '!'
}

const createTeacherSchema = z.object({
  email:      z.string().email('Email invalide'),
  first_name: z.string().min(2),
  last_name:  z.string().min(2),
  phone:      z.string().optional(),
  subjects:   z.array(z.string().uuid()).optional(), // IDs des matières
})

const createStudentSchema = z.object({
  email:          z.string().email('Email invalide'),
  first_name:     z.string().min(2),
  last_name:      z.string().min(2),
  phone:          z.string().optional(),
  class_id:       z.string().uuid('ID de classe invalide'),
  student_number: z.string().optional(),
})

const createAdminSchema = z.object({
  email:        z.string().email('Email invalide'),
  first_name:   z.string().min(2),
  last_name:    z.string().min(2),
  phone:        z.string().optional(),
  staff_role_id: z.string().uuid('ID de rôle invalide'),
})

const createRoleSchema = z.object({
  name:        z.string().min(2, 'Nom du rôle requis'),
  description: z.string().optional(),
  permissions: z.array(z.nativeEnum(Permission)),
})

export async function userRoutes(app: FastifyInstance) {

  // ── Rôles du personnel ──────────────────────────────────────────────────────

  /** GET /users/roles — Lister les rôles de l'établissement */
  app.get('/roles', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const roles = await prisma.staffRole.findMany({
      where: { school_id: auth.school_id },
      include: { _count: { select: { users: true } } },
      orderBy: { name: 'asc' },
    })
    return reply.send(successResponse(roles))
  })

  /** POST /users/roles — Créer un rôle (directeur seulement) */
  app.post('/roles', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })
    if (auth.role !== 'SCHOOL_DIRECTOR') {
      return reply.status(403).send({ success: false, error: { message: 'Seul le directeur peut créer des rôles', code: 'FORBIDDEN' } })
    }

    const body = createRoleSchema.parse(request.body)

    const existing = await prisma.staffRole.findFirst({
      where: { school_id: auth.school_id, name: body.name },
    })
    if (existing) throw new ConflictError(`Un rôle nommé "${body.name}" existe déjà`)

    const role = await prisma.staffRole.create({
      data: { school_id: auth.school_id, ...body },
    })
    return reply.status(201).send(successResponse(role, 'Rôle créé'))
  })

  /** PATCH /users/roles/:id — Modifier un rôle */
  app.patch('/roles/:id', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth || auth.role !== 'SCHOOL_DIRECTOR') {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const { id } = request.params as { id: string }
    const body = createRoleSchema.partial().parse(request.body)
    const role = await prisma.staffRole.update({ where: { id }, data: body })
    return reply.send(successResponse(role))
  })

  /** DELETE /users/roles/:id — Supprimer un rôle */
  app.delete('/roles/:id', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth || auth.role !== 'SCHOOL_DIRECTOR') {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }
    const { id } = request.params as { id: string }
    // Retirer ce rôle aux utilisateurs qui l'ont
    await prisma.user.updateMany({ where: { staff_role_id: id }, data: { staff_role_id: null } })
    await prisma.staffRole.delete({ where: { id } })
    return reply.send(successResponse(null, 'Rôle supprimé'))
  })

  // ── Lister utilisateurs ─────────────────────────────────────────────────────

  /** GET /users — Lister les utilisateurs */
  app.get('/', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })
    if (!['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN'].includes(auth.role)) {
      return reply.status(403).send({ success: false, error: { message: 'Accès refusé' } })
    }

    const query = request.query as any
    const { page, limit, skip } = parsePagination(query)
    const { role, search, active } = query

    const where: any = {
      school_id: auth.school_id,
      ...(role && { role: role as UserRole }),
      ...(active !== undefined && { status: active === 'true' ? 'ACTIVE' : 'INACTIVE' }),
      ...(search && {
        OR: [
          { first_name: { contains: search, mode: 'insensitive' } },
          { last_name:  { contains: search, mode: 'insensitive' } },
          { email:      { contains: search, mode: 'insensitive' } },
        ],
      }),
    }

    const [data, total] = await Promise.all([
      prisma.user.findMany({
        where, skip, take: limit,
        orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }],
        select: {
          id: true, email: true, first_name: true, last_name: true,
          role: true, phone: true, status: true, created_at: true, last_seen_at: true,
          staff_role: { select: { id: true, name: true } },
          enrollments: { select: { class: { select: { id: true, name: true } } }, take: 1 },
        },
      }),
      prisma.user.count({ where }),
    ])

    return reply.send(successResponse(buildPaginatedResult(data, total, page, limit)))
  })

  // ── Créer professeur ────────────────────────────────────────────────────────

  /** POST /users/teachers — Créer un professeur + envoyer email */
  app.post('/teachers', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    // Vérifier permission MANAGE_TEACHERS
    const canCreate = auth.role === 'SCHOOL_DIRECTOR' ||
      (auth.role === 'SCHOOL_ADMIN' && await hasPermission(auth.user_id, Permission.MANAGE_TEACHERS))
    if (!canCreate) {
      return reply.status(403).send({ success: false, error: { message: 'Vous n\'avez pas la permission de créer des professeurs', code: 'FORBIDDEN' } })
    }

    const body = createTeacherSchema.parse(request.body)

    // Vérifier unicité email
    const existing = await prisma.user.findUnique({ where: { email: body.email } })
    if (existing) throw new ConflictError(`L'email "${body.email}" est déjà utilisé`)

    // Générer mot de passe temporaire
    const tempPassword = generatePassword()
    const password_hash = await bcrypt.hash(tempPassword, 12)

    // Récupérer infos école
    const school = await prisma.school.findUnique({ where: { id: auth.school_id } })
    if (!school) throw new NotFoundError('École')

    // Créer l'utilisateur
    const teacher = await prisma.user.create({
      data: {
        school_id: auth.school_id,
        email: body.email,
        password_hash,
        first_name: body.first_name,
        last_name: body.last_name,
        phone: body.phone,
        role: UserRole.TEACHER,
        status: 'ACTIVE',
        created_by: auth.user_id,
        invited_at: new Date(),
        activated_at: new Date(),
      },
    })

    // Envoyer email avec identifiants
    const tpl = templateTeacherInvitation({
      school_name: school.name,
      teacher_name: `${body.first_name} ${body.last_name}`,
      email: body.email,
      password: tempPassword,
      login_url: `${APP_URL}/login`,
    })
    await sendEmail({ to: body.email, ...tpl })

    const { password_hash: _, ...safeTeacher } = teacher as any
    return reply.status(201).send(successResponse(safeTeacher, 'Professeur créé. Un email avec ses identifiants a été envoyé.'))
  })

  // ── Créer élève ─────────────────────────────────────────────────────────────

  /** POST /users/students — Créer un élève + envoyer email */
  app.post('/students', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const canCreate = auth.role === 'SCHOOL_DIRECTOR' ||
      (auth.role === 'SCHOOL_ADMIN' && await hasPermission(auth.user_id, Permission.MANAGE_STUDENTS))
    if (!canCreate) {
      return reply.status(403).send({ success: false, error: { message: 'Vous n\'avez pas la permission de créer des élèves', code: 'FORBIDDEN' } })
    }

    const body = createStudentSchema.parse(request.body)

    const existing = await prisma.user.findUnique({ where: { email: body.email } })
    if (existing) throw new ConflictError(`L'email "${body.email}" est déjà utilisé`)

    // Vérifier que la classe existe dans l'école
    const classe = await prisma.class.findFirst({
      where: { id: body.class_id, school_id: auth.school_id },
    })
    if (!classe) throw new NotFoundError('Classe', body.class_id)

    const school = await prisma.school.findUnique({ where: { id: auth.school_id } })
    if (!school) throw new NotFoundError('École')

    const tempPassword = generatePassword()
    const password_hash = await bcrypt.hash(tempPassword, 12)

    // Créer l'élève
    const student = await prisma.user.create({
      data: {
        school_id: auth.school_id,
        email: body.email,
        password_hash,
        first_name: body.first_name,
        last_name: body.last_name,
        phone: body.phone,
        role: UserRole.STUDENT,
        status: 'ACTIVE',
        created_by: auth.user_id,
        invited_at: new Date(),
        activated_at: new Date(),
      },
    })

    // Inscrire dans la classe
    await prisma.enrollment.create({
      data: {
        student_id: student.id,
        class_id: body.class_id,
        student_number: body.student_number,
      },
    })

    // Envoyer email
    const tpl = templateStudentInvitation({
      school_name: school.name,
      student_name: `${body.first_name} ${body.last_name}`,
      email: body.email,
      password: tempPassword,
      class_name: classe.name,
      login_url: `${APP_URL}/login`,
    })
    await sendEmail({ to: body.email, ...tpl })

    const { password_hash: _, ...safeStudent } = student as any
    return reply.status(201).send(successResponse(safeStudent, 'Élève créé. Un email avec ses identifiants a été envoyé.'))
  })

  // ── Créer membre administration ─────────────────────────────────────────────

  /** POST /users/staff — Créer un membre admin */
  app.post('/staff', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const canCreate = auth.role === 'SCHOOL_DIRECTOR' ||
      (auth.role === 'SCHOOL_ADMIN' && await hasPermission(auth.user_id, Permission.MANAGE_STAFF))
    if (!canCreate) {
      return reply.status(403).send({ success: false, error: { message: 'Permission insuffisante', code: 'FORBIDDEN' } })
    }

    const body = createAdminSchema.parse(request.body)

    const existing = await prisma.user.findUnique({ where: { email: body.email } })
    if (existing) throw new ConflictError(`L'email "${body.email}" est déjà utilisé`)

    // Vérifier que le rôle appartient à cette école
    const staffRole = await prisma.staffRole.findFirst({
      where: { id: body.staff_role_id, school_id: auth.school_id },
    })
    if (!staffRole) throw new NotFoundError('Rôle', body.staff_role_id)

    const school = await prisma.school.findUnique({ where: { id: auth.school_id } })
    if (!school) throw new NotFoundError('École')

    const tempPassword = generatePassword()
    const password_hash = await bcrypt.hash(tempPassword, 12)

    const staff = await prisma.user.create({
      data: {
        school_id: auth.school_id,
        staff_role_id: body.staff_role_id,
        email: body.email,
        password_hash,
        first_name: body.first_name,
        last_name: body.last_name,
        phone: body.phone,
        role: UserRole.SCHOOL_ADMIN,
        status: 'ACTIVE',
        created_by: auth.user_id,
        invited_at: new Date(),
        activated_at: new Date(),
      },
    })

    const tpl = templateAdminInvitation({
      school_name: school.name,
      admin_name: `${body.first_name} ${body.last_name}`,
      email: body.email,
      password: tempPassword,
      role_name: staffRole.name,
      login_url: `${APP_URL}/login`,
    })
    await sendEmail({ to: body.email, ...tpl })

    const { password_hash: _, ...safeStaff } = staff as any
    return reply.status(201).send(successResponse(safeStaff, 'Membre de l\'administration créé. Un email a été envoyé.'))
  })

  // ── Désactiver / Modifier ───────────────────────────────────────────────────

  /** PATCH /users/:id — Modifier un utilisateur */
  app.patch('/:id', async (request: any, reply) => {
    const auth = getAuth(request)
    if (!auth) return reply.status(401).send({ success: false, error: { message: 'Non authentifié' } })

    const { id } = request.params as { id: string }
    const body = z.object({
      first_name:    z.string().min(2).optional(),
      last_name:     z.string().min(2).optional(),
      phone:         z.string().optional(),
      status:        z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
      staff_role_id: z.string().uuid().optional(),
    }).parse(request.body)

    const user = await prisma.user.findUnique({ where: { id } })
    if (!user) throw new NotFoundError('Utilisateur', id)
    if (user.school_id !== auth.school_id && auth.role !== 'SUPER_ADMIN') throw new ForbiddenError()

    const updated = await prisma.user.update({ where: { id }, data: body })
    const { password_hash: _, ...safe } = updated as any
    return reply.send(successResponse(safe))
  })

  /** GET /users/permissions — Liste toutes les permissions disponibles */
  app.get('/permissions', async (_request, reply) => {
    return reply.send(successResponse(Object.values(Permission).map(p => ({
      key: p,
      label: PERMISSION_LABELS[p] ?? p,
    }))))
  })
}

const PERMISSION_LABELS: Record<string, string> = {
  MANAGE_STAFF:       'Gérer le personnel administratif',
  MANAGE_TEACHERS:    'Créer et gérer les professeurs',
  MANAGE_STUDENTS:    'Créer et gérer les élèves',
  MANAGE_CLASSES:     'Gérer les classes',
  MANAGE_SUBJECTS:    'Gérer les matières',
  MANAGE_TIMETABLE:   'Gérer l\'emploi du temps',
  MANAGE_EXAMS:       'Créer et gérer les examens',
  MANAGE_GRADES:      'Saisir et modifier les notes',
  GENERATE_BULLETINS: 'Générer les bulletins',
  SEND_ANNOUNCEMENTS: 'Envoyer des annonces',
  MANAGE_CHANNELS:    'Gérer la messagerie',
  MANAGE_BILLING:     'Gérer la facturation',
  VIEW_REPORTS:       'Voir les rapports',
  MANAGE_SETTINGS:    'Paramètres de l\'établissement',
}
