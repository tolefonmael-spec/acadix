// Helper JWT partagé — remplace l'ancien système "tenant"
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET ?? 'change_me_in_production'

export interface JwtUser {
  user_id: string
  email: string
  role: string
  school_id: string | null
  permissions: string[]
}

export function getAuth(request: any): JwtUser | null {
  try {
    const auth = request.headers.authorization
    if (!auth?.startsWith('Bearer ')) return null
    return jwt.verify(auth.slice(7), JWT_SECRET) as JwtUser
  } catch { return null }
}

export function requireAuth(request: any, reply: any): JwtUser | null {
  const user = getAuth(request)
  if (!user) {
    reply.status(401).send({ success: false, error: { message: 'Non authentifié', code: 'UNAUTHORIZED' } })
    return null
  }
  return user
}

const ADMIN_ROLES = ['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN']
export function isAdmin(role: string): boolean {
  return ADMIN_ROLES.includes(role)
}
