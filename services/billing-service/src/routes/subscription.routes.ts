// services/billing-service/src/routes/subscription.routes.ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PrismaClient, SubscriptionPlan, SubscriptionStatus } from '@prisma/client'
import { successResponse, NotFoundError, AppError, requireRole } from '@acadix/utils'
import Stripe from 'stripe'
import {
  createFedaPayTransaction,
  getFedaPayTransaction,
  PLAN_PRICES_FCFA,
} from '../lib/fedapay'

const prisma = new PrismaClient()
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? 'sk_test_placeholder', {
  apiVersion: '2023-10-16',
})

// Prix Stripe par plan (en XOF centimes = FCFA)
const PLAN_PRICES: Record<SubscriptionPlan, { amount: number; stripe_price_id: string }> = {
  STARTER:    { amount: 5000000,  stripe_price_id: process.env.STRIPE_PRICE_STARTER    ?? 'price_starter' },
  PRO:        { amount: 15000000, stripe_price_id: process.env.STRIPE_PRICE_PRO        ?? 'price_pro' },
  ENTERPRISE: { amount: 0,        stripe_price_id: process.env.STRIPE_PRICE_ENTERPRISE ?? 'price_enterprise' },
}

export async function subscriptionRoutes(app: FastifyInstance) {

  /** GET /subscriptions/current — abonnement actif de l'école */
  app.get('/current', async (request, reply) => {
    const tenant = (request as any).tenant

    const subscription = await prisma.subscription.findFirst({
      where: {
        school_id: tenant.school_id,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] },
      },
      orderBy: { created_at: 'desc' },
    })

    if (!subscription) {
      return reply.send(successResponse(null))
    }

    // Enrichir avec les limites du plan
    const limits = getPlanLimits(subscription.plan)

    return reply.send(successResponse({ ...subscription, limits }))
  })

  /** GET /subscriptions — tous les abonnements (super admin) */
  app.get('/', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN')

    const subscriptions = await prisma.subscription.findMany({
      include: { school: { select: { id: true, name: true, subdomain: true } } },
      orderBy: { created_at: 'desc' },
    })
    return reply.send(successResponse(subscriptions))
  })

  /** POST /subscriptions/checkout — créer une session Stripe Checkout */
  app.post('/checkout', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN')

    const { plan } = z.object({
      plan: z.nativeEnum(SubscriptionPlan),
    }).parse(request.body)

    if (plan === SubscriptionPlan.ENTERPRISE) {
      throw new AppError('Les abonnements Enterprise nécessitent un contact commercial', 400, 'CONTACT_SALES')
    }

    const school = await prisma.school.findUnique({ where: { id: tenant.school_id } })
    if (!school) throw new NotFoundError('École', tenant.school_id)

    const priceInfo = PLAN_PRICES[plan]

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceInfo.stripe_price_id, quantity: 1 }],
      metadata: {
        school_id: school.id,
        plan,
      },
      success_url: `${process.env.APP_URL}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.APP_URL}/billing/cancel`,
      customer_email: school.email ?? undefined,
    })

    return reply.send(successResponse({ checkout_url: session.url, session_id: session.id }))
  })

  /** POST /subscriptions/cancel — annuler l'abonnement */
  app.post('/cancel', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN')

    const subscription = await prisma.subscription.findFirst({
      where: { school_id: tenant.school_id, status: SubscriptionStatus.ACTIVE },
    })
    if (!subscription) throw new NotFoundError('Abonnement actif')

    // Annuler côté Stripe à la fin de la période
    if (subscription.stripe_sub_id) {
      await stripe.subscriptions.update(subscription.stripe_sub_id, {
        cancel_at_period_end: true,
      })
    }

    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: SubscriptionStatus.CANCELLED },
    })

    return reply.send(successResponse(null, 'Abonnement annulé à la fin de la période'))
  })

  /** POST /subscriptions/checkout/fedapay — créer une transaction FedaPay (FCFA) */
  app.post('/checkout/fedapay', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'SCHOOL_DIRECTOR')

    const { plan } = z.object({
      plan: z.nativeEnum(SubscriptionPlan),
    }).parse(request.body)

    if (plan === SubscriptionPlan.ENTERPRISE) {
      throw new AppError('Les abonnements Enterprise nécessitent un contact commercial', 400, 'CONTACT_SALES')
    }

    const school = await prisma.school.findUnique({ where: { id: tenant.school_id } })
    if (!school) throw new NotFoundError('École', tenant.school_id)

    const amount = PLAN_PRICES_FCFA[plan]
    if (!amount) {
      throw new AppError('Plan invalide', 400, 'INVALID_PLAN')
    }

    const APP_URL = process.env.APP_URL ?? 'http://localhost:3000'

    const transaction = await createFedaPayTransaction({
      amount,
      description: `Acadix ${plan} — ${school.name} (1 mois)`,
      customer: {
        firstname: school.director_name.split(' ')[0] ?? school.director_name,
        lastname:  school.director_name.split(' ').slice(1).join(' ') || '-',
        email:     school.email ?? `contact@${school.subdomain}.acadix.bj`,
      },
      callback_url: `${APP_URL}/billing/fedapay-callback`,
      metadata: {
        school_id: school.id,
        plan,
      },
    })

    app.log.info({ school_id: school.id, plan, transaction_id: transaction.id }, 'FedaPay transaction created')

    return reply.send(successResponse({
      payment_url:    transaction.payment_url,
      transaction_id: transaction.id,
      amount_fcfa:    amount,
      plan,
    }))
  })

  /** GET /subscriptions/checkout/fedapay/:transactionId — vérifier statut paiement */
  app.get('/checkout/fedapay/:transactionId', async (request, reply) => {
    const tenant = (request as any).tenant
    requireRole(tenant.user_role, 'SUPER_ADMIN', 'SCHOOL_ADMIN', 'SCHOOL_DIRECTOR')

    const { transactionId } = request.params as { transactionId: string }
    const transaction = await getFedaPayTransaction(parseInt(transactionId))

    if (transaction.status === 'approved') {
      // Activer / renouveler l'abonnement
      const meta = (transaction as any).metadata ?? {}
      if (meta.school_id) {
        const expires = new Date()
        expires.setMonth(expires.getMonth() + 1)

        await prisma.subscription.upsert({
          where: { id: `fedapay-${transaction.id}` },
          update: { status: SubscriptionStatus.ACTIVE, expires_at: expires, updated_at: new Date() },
          create: {
            id:         `fedapay-${transaction.id}`,
            school_id:  meta.school_id,
            plan:       meta.plan as SubscriptionPlan,
            status:     SubscriptionStatus.ACTIVE,
            started_at: new Date(),
            expires_at: expires,
          },
        })
      }
    }

    return reply.send(successResponse({
      transaction_id: transaction.id,
      status:         transaction.status,
      amount:         transaction.amount,
      approved:       transaction.status === 'approved',
    }))
  })

  /** GET /subscriptions/plans — détails des plans disponibles */
  app.get('/plans', async (_request, reply) => {
    return reply.send(successResponse([
      {
        id: SubscriptionPlan.STARTER,
        name: 'Starter',
        price_monthly_fcfa: 50000,  // 50 000 FCFA
        max_students: 200,
        storage_gb: 10,
        features: [
          'Gestion de classes et matières',
          'Examens QCM en ligne',
          'Notes et bulletins PDF',
          'Messagerie de classe',
          'Support email',
        ],
      },
      {
        id: SubscriptionPlan.PRO,
        name: 'Pro',
        price_monthly_fcfa: 150000,  // 150 000 FCFA
        max_students: 1000,
        storage_gb: 50,
        features: [
          'Tout Starter inclus',
          'Surveillance anti-triche avancée',
          'Examens questions ouvertes',
          'Analytics et statistiques',
          'API access',
          'Support prioritaire',
        ],
      },
      {
        id: SubscriptionPlan.ENTERPRISE,
        name: 'Enterprise',
        price_monthly_fcfa: null,
        max_students: null,
        storage_gb: null,
        features: [
          'Tout Pro inclus',
          'Étudiants illimités',
          'Stockage illimité',
          'SSO / SAML',
          'SLA garanti 99.9%',
          'Support dédié 24/7',
          'Onboarding personnalisé',
        ],
      },
    ]))
  })
}

function getPlanLimits(plan: SubscriptionPlan) {
  const limits = {
    STARTER:    { max_students: 200,  storage_gb: 10,  api_access: false },
    PRO:        { max_students: 1000, storage_gb: 50,  api_access: true },
    ENTERPRISE: { max_students: null, storage_gb: null, api_access: true },
  }
  return limits[plan]
}
