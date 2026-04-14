// services/billing-service/src/routes/webhook.routes.ts
import { FastifyInstance } from 'fastify'
import { PrismaClient, SubscriptionPlan, SubscriptionStatus } from '@prisma/client'
import Stripe from 'stripe'

const prisma = new PrismaClient()
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? 'sk_test_placeholder', {
  apiVersion: '2023-10-16',
})
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? ''

export async function webhookRoutes(app: FastifyInstance) {

  /**
   * POST /webhooks/stripe
   * Reçoit les événements Stripe (paiement réussi, abonnement annulé, etc.)
   * IMPORTANT: Ne pas parser le body en JSON — Stripe a besoin du raw body pour la signature
   */
  app.post('/stripe', {
    config: { rawBody: true },
  }, async (request, reply) => {
    const sig = request.headers['stripe-signature'] as string
    const rawBody = (request as any).rawBody as Buffer

    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(rawBody, sig, WEBHOOK_SECRET)
    } catch (err: any) {
      app.log.error({ err: err.message }, 'Stripe webhook signature verification failed')
      return reply.status(400).send({ error: `Webhook Error: ${err.message}` })
    }

    app.log.info({ event_type: event.type, event_id: event.id }, 'Stripe webhook received')

    try {
      switch (event.type) {

        // ── Paiement réussi → activer / renouveler l'abonnement ──────────────
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session
          const { school_id, plan } = session.metadata ?? {}

          if (!school_id || !plan) break

          const stripeSubscriptionId = session.subscription as string
          const stripeSub = await stripe.subscriptions.retrieve(stripeSubscriptionId)

          await prisma.subscription.upsert({
            where: { id: `stripe-${stripeSubscriptionId}` },
            update: {
              status: SubscriptionStatus.ACTIVE,
              stripe_sub_id: stripeSubscriptionId,
              expires_at: new Date(stripeSub.current_period_end * 1000),
              updated_at: new Date(),
            },
            create: {
              id: `stripe-${stripeSubscriptionId}`,
              school_id,
              plan: plan as SubscriptionPlan,
              status: SubscriptionStatus.ACTIVE,
              started_at: new Date(stripeSub.current_period_start * 1000),
              expires_at: new Date(stripeSub.current_period_end * 1000),
              stripe_sub_id: stripeSubscriptionId,
            },
          })

          app.log.info({ school_id, plan }, 'Subscription activated')
          break
        }

        // ── Renouvellement automatique réussi ─────────────────────────────────
        case 'invoice.payment_succeeded': {
          const invoice = event.data.object as Stripe.Invoice
          if (invoice.subscription) {
            const stripeSub = await stripe.subscriptions.retrieve(invoice.subscription as string)
            await prisma.subscription.updateMany({
              where: { stripe_sub_id: invoice.subscription as string },
              data: {
                status: SubscriptionStatus.ACTIVE,
                expires_at: new Date(stripeSub.current_period_end * 1000),
              },
            })
          }
          break
        }

        // ── Paiement échoué → suspendre ───────────────────────────────────────
        case 'invoice.payment_failed': {
          const invoice = event.data.object as Stripe.Invoice
          if (invoice.subscription) {
            await prisma.subscription.updateMany({
              where: { stripe_sub_id: invoice.subscription as string },
              data: { status: SubscriptionStatus.SUSPENDED },
            })
            app.log.warn({ stripe_sub_id: invoice.subscription }, 'Subscription suspended — payment failed')
          }
          break
        }

        // ── Abonnement annulé ─────────────────────────────────────────────────
        case 'customer.subscription.deleted': {
          const sub = event.data.object as Stripe.Subscription
          await prisma.subscription.updateMany({
            where: { stripe_sub_id: sub.id },
            data: { status: SubscriptionStatus.CANCELLED },
          })
          app.log.info({ stripe_sub_id: sub.id }, 'Subscription cancelled')
          break
        }

        // ── Upgrade / downgrade de plan ───────────────────────────────────────
        case 'customer.subscription.updated': {
          const sub = event.data.object as Stripe.Subscription
          const newPriceId = sub.items.data[0]?.price.id

          // Mapper le price_id vers le plan Acadix
          const planMap: Record<string, SubscriptionPlan> = {
            [process.env.STRIPE_PRICE_STARTER ?? 'price_starter']: SubscriptionPlan.STARTER,
            [process.env.STRIPE_PRICE_PRO ?? 'price_pro']: SubscriptionPlan.PRO,
          }
          const newPlan = newPriceId ? planMap[newPriceId] : undefined

          if (newPlan) {
            await prisma.subscription.updateMany({
              where: { stripe_sub_id: sub.id },
              data: {
                plan: newPlan,
                expires_at: new Date(sub.current_period_end * 1000),
              },
            })
          }
          break
        }

        default:
          app.log.info({ event_type: event.type }, 'Unhandled Stripe event')
      }
    } catch (err) {
      app.log.error({ err, event_type: event.type }, 'Error processing Stripe webhook')
      // Ne pas renvoyer d'erreur à Stripe — il réessaierait en boucle
    }

    return reply.status(200).send({ received: true })
  })
}
