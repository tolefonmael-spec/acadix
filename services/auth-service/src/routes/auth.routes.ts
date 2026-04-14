// services/auth-service/src/routes/auth.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { successResponse, errorResponse } from '@acadix/utils'

const prisma = new PrismaClient()
const JWT_SECRET = process.env.JWT_SECRET ?? 'change_me_in_production'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '24h'

const loginSchema = z.object({
  email:    z.string().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
})

const registerSchema = z.object({
  // Informations école
  school_name:      z.string().min(3, 'Nom trop court'),
  school_subdomain: z.string().min(3).regex(/^[a-z0-9-]+$/, 'Minuscules, chiffres et tirets'),
  school_city:      z.string().optional(),
  school_phone:     z.string().optional(),
  school_email:     z.string().email().optional(),
  // Informations directeur
  first_name:  z.string().min(2),
  last_name:   z.string().min(2),
  email:       z.string().email('Email invalide'),
  password:    z.string().min(8).regex(/[A-Z]/, 'Au moins 1 majuscule').regex(/[0-9]/, 'Au moins 1 chiffre'),
  phone:       z.string().optional(),
})

const changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password:     z.string().min(8).regex(/[A-Z]/, 'Au moins 1 majuscule').regex(/[0-9]/, 'Au moins 1 chiffre'),
})

export async function authRoutes(app: FastifyInstance) {

  /**
   * POST /auth/login
   */
  app.post('/login', async (request, reply) => {
    const { email, password } = loginSchema.parse(request.body)

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        school:    { select: { id: true, name: true, subdomain: true, logo_url: true } },
        staff_role: { select: { id: true, name: true, permissions: true } },
      },
    })

    if (!user || user.status === 'INACTIVE' || user.status === 'SUSPENDED') {
      return reply.status(401).send(errorResponse('Email ou mot de passe incorrect', 'INVALID_CREDENTIALS'))
    }

    if (!user.password_hash) {
      return reply.status(401).send(errorResponse('Compte non activé — contactez votre administrateur', 'ACCOUNT_NOT_ACTIVATED'))
    }

    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) {
      return reply.status(401).send(errorResponse('Email ou mot de passe incorrect', 'INVALID_CREDENTIALS'))
    }

    // Créer le JWT avec toutes les infos utiles pour les services
    const payload = {
      user_id:   user.id,
      email:     user.email,
      role:      user.role,
      school_id: user.school_id,
      permissions: user.staff_role?.permissions ?? [],
    }
    const access_token  = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as any)
    const refresh_token = jwt.sign({ user_id: user.id }, JWT_SECRET, { expiresIn: '7d' } as any)

    await prisma.user.update({ where: { id: user.id }, data: { last_seen_at: new Date() } })

    const { password_hash: _, ...safeUser } = user as any
    return reply.send(successResponse({ user: safeUser, tokens: { access_token, refresh_token } }))
  })

  /**
   * POST /auth/register
   * Crée un établissement + un compte directeur
   */
  app.post('/register', async (request, reply) => {
    const data = registerSchema.parse(request.body)

    // Vérifier unicité subdomain et email
    const [subExists, emailExists] = await Promise.all([
      prisma.school.findUnique({ where: { subdomain: data.school_subdomain } }),
      prisma.user.findUnique({ where: { email: data.email } }),
    ])
    if (subExists) {
      return reply.status(409).send(errorResponse(`Le sous-domaine "${data.school_subdomain}" est déjà utilisé`, 'SUBDOMAIN_TAKEN'))
    }
    if (emailExists) {
      return reply.status(409).send(errorResponse(`L'email "${data.email}" est déjà utilisé`, 'EMAIL_TAKEN'))
    }

    const password_hash = await bcrypt.hash(data.password, 12)

    // Transaction : créer école + directeur + abonnement trial
    const result = await prisma.$transaction(async (tx) => {
      // 1. École
      const school = await tx.school.create({
        data: {
          name:          data.school_name,
          subdomain:     data.school_subdomain,
          director_name: `${data.first_name} ${data.last_name}`,
          city:          data.school_city,
          phone:         data.school_phone,
          email:         data.school_email,
        },
      })

      // 2. Directeur
      const director = await tx.user.create({
        data: {
          school_id:     school.id,
          email:         data.email,
          password_hash,
          first_name:    data.first_name,
          last_name:     data.last_name,
          phone:         data.phone,
          role:          'SCHOOL_DIRECTOR',
          status:        'ACTIVE',
          activated_at:  new Date(),
        },
      })

      // 3. Abonnement Trial 30 jours
      const expires = new Date()
      expires.setDate(expires.getDate() + 30)
      await tx.subscription.create({
        data: {
          school_id:  school.id,
          plan:       'STARTER',
          status:     'TRIAL',
          expires_at: expires,
        },
      })

      return { school, director }
    })

    const payload = {
      user_id:   result.director.id,
      email:     result.director.email,
      role:      result.director.role,
      school_id: result.school.id,
      permissions: [],
    }
    const access_token  = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as any)
    const refresh_token = jwt.sign({ user_id: result.director.id }, JWT_SECRET, { expiresIn: '7d' } as any)

    const { password_hash: _, ...safeDirector } = result.director as any
    return reply.status(201).send(successResponse({
      user: { ...safeDirector, school: result.school },
      tokens: { access_token, refresh_token },
    }, 'Établissement créé avec succès !'))
  })

  /**
   * GET /auth/me
   */
  app.get('/me', async (request, reply) => {
    const auth = request.headers.authorization
    if (!auth?.startsWith('Bearer ')) {
      return reply.status(401).send(errorResponse('Token manquant', 'UNAUTHORIZED'))
    }
    try {
      const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as any
      const user = await prisma.user.findUnique({
        where: { id: decoded.user_id },
        include: {
          school:     { select: { id: true, name: true, subdomain: true, logo_url: true } },
          staff_role: { select: { id: true, name: true, permissions: true } },
        },
      })
      if (!user || user.status === 'INACTIVE') {
        return reply.status(401).send(errorResponse('Utilisateur introuvable', 'UNAUTHORIZED'))
      }
      const { password_hash: _, ...safe } = user as any
      return reply.send(successResponse(safe))
    } catch {
      return reply.status(401).send(errorResponse('Token invalide ou expiré', 'INVALID_TOKEN'))
    }
  })

  /**
   * POST /auth/change-password
   */
  app.post('/change-password', async (request, reply) => {
    const auth = request.headers.authorization
    if (!auth?.startsWith('Bearer ')) {
      return reply.status(401).send(errorResponse('Non authentifié', 'UNAUTHORIZED'))
    }
    const { current_password, new_password } = changePasswordSchema.parse(request.body)

    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as any
    const user = await prisma.user.findUnique({ where: { id: decoded.user_id } })
    if (!user?.password_hash) {
      return reply.status(400).send(errorResponse('Erreur de compte', 'ERROR'))
    }

    const valid = await bcrypt.compare(current_password, user.password_hash)
    if (!valid) {
      return reply.status(400).send(errorResponse('Mot de passe actuel incorrect', 'WRONG_PASSWORD'))
    }

    const new_hash = await bcrypt.hash(new_password, 12)
    await prisma.user.update({ where: { id: user.id }, data: { password_hash: new_hash } })

    return reply.send(successResponse(null, 'Mot de passe modifié avec succès'))
  })

  /**
   * POST /auth/logout
   */
  app.post('/logout', async (_request, reply) => {
    return reply.send(successResponse(null, 'Déconnecté'))
  })
}
