// packages/utils/src/index.ts
// Utilitaires partagés entre tous les microservices Acadix

// ─────────────────────────────────────────────────────────────────────────────
// TENANT CONTEXT
// ─────────────────────────────────────────────────────────────────────────────

export interface TenantContext {
  tenant_id: string
  school_id: string
  user_id: string
  user_role: string
  cognito_sub: string
}

// ─────────────────────────────────────────────────────────────────────────────
// PAGINATION
// ─────────────────────────────────────────────────────────────────────────────

export interface PaginationQuery {
  page?: number
  limit?: number
  sort_by?: string
  sort_order?: 'asc' | 'desc'
}

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  limit: number
  has_more: boolean
}

export function parsePagination(query: PaginationQuery) {
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20))
  const skip = (page - 1) * limit
  return { page, limit, skip }
}

export function buildPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResult<T> {
  return { data, total, page, limit, has_more: page * limit < total }
}

// ─────────────────────────────────────────────────────────────────────────────
// ERROR CLASSES
// ─────────────────────────────────────────────────────────────────────────────

export class AppError extends Error {
  constructor(
    public readonly message: string,
    public readonly statusCode: number = 400,
    public readonly code: string = 'BAD_REQUEST'
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super(
      id ? `${resource} '${id}' introuvable` : `${resource} introuvable`,
      404,
      'NOT_FOUND'
    )
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Accès refusé') {
    super(message, 403, 'FORBIDDEN')
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Non authentifié') {
    super(message, 401, 'UNAUTHORIZED')
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT')
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// RESPONSE HELPERS
// ─────────────────────────────────────────────────────────────────────────────

export function successResponse<T>(data: T, message?: string) {
  return { success: true, data, ...(message && { message }) }
}

export function errorResponse(message: string, code?: string, details?: unknown) {
  return { success: false, error: { message, code: code ?? 'ERROR', ...(details && { details }) } }
}

// ─────────────────────────────────────────────────────────────────────────────
// GLOBAL ERROR HANDLER (Fastify compatible — types any pour éviter la dep)
// ─────────────────────────────────────────────────────────────────────────────

export function globalErrorHandler(error: Error, request: any, reply: any) {
  if (request?.log?.error) {
    request.log.error({ err: error }, 'Request error')
  }

  if (error instanceof AppError) {
    return reply.status(error.statusCode).send(
      errorResponse(error.message, error.code)
    )
  }

  // Prisma unique constraint
  if ((error as any).code === 'P2002') {
    return reply.status(409).send(errorResponse('Cette ressource existe déjà', 'CONFLICT'))
  }
  // Prisma record not found
  if ((error as any).code === 'P2025') {
    return reply.status(404).send(errorResponse('Ressource introuvable', 'NOT_FOUND'))
  }
  // Zod validation
  if (error.name === 'ZodError') {
    return reply.status(400).send(errorResponse('Données invalides : ' + error.message, 'VALIDATION_ERROR'))
  }

  console.error('Unhandled error:', error)
  return reply.status(500).send(errorResponse('Erreur interne du serveur', 'INTERNAL_ERROR'))
}

// ─────────────────────────────────────────────────────────────────────────────
// ROLE GUARDS
// ─────────────────────────────────────────────────────────────────────────────

export type UserRole = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT'

export function requireRole(userRole: string, ...allowedRoles: UserRole[]): void {
  if (!allowedRoles.includes(userRole as UserRole)) {
    throw new ForbiddenError(
      `Rôle '${userRole}' insuffisant. Requis: ${allowedRoles.join(' | ')}`
    )
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CALCULATION HELPERS
// ─────────────────────────────────────────────────────────────────────────────

export function calculateAverage(
  grades: Array<{ value: number; coefficient: number }>
): number {
  const totalCoeff = grades.reduce((sum, g) => sum + g.coefficient, 0)
  if (totalCoeff === 0) return 0
  const weightedSum = grades.reduce((sum, g) => sum + g.value * g.coefficient, 0)
  return Math.round((weightedSum / totalCoeff) * 100) / 100
}

export function isValidGrade(value: number, max = 20): boolean {
  return value >= 0 && value <= max && Number.isFinite(value)
}

// ─────────────────────────────────────────────────────────────────────────────
// MISC
// ─────────────────────────────────────────────────────────────────────────────

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Export email service
export { sendEmail, templateTeacherInvitation, templateStudentInvitation, templateAdminInvitation, templateBulletinReady } from './email'
