// services/billing-service/src/lib/fedapay.ts
// Intégration FedaPay — passerelle de paiement béninoise
// Supporte : MTN Mobile Money, Moov Money, carte bancaire (VISA/Mastercard)
// Docs : https://docs.fedapay.com
// Les montants sont en XOF (FCFA) — unité entière (pas de centimes)

const FEDAPAY_SECRET_KEY = process.env.FEDAPAY_SECRET_KEY ?? ''
const FEDAPAY_BASE_URL   = process.env.NODE_ENV === 'production'
  ? 'https://api.fedapay.com/v1'
  : 'https://sandbox-api.fedapay.com/v1'

// Prix des plans en FCFA
export const PLAN_PRICES_FCFA = {
  STARTER:    50_000,   // 50 000 FCFA / mois
  PRO:        150_000,  // 150 000 FCFA / mois
  ENTERPRISE: 0,        // Sur devis
} as const

export interface FedaPayTransaction {
  id:          number
  reference:   string
  amount:      number
  currency:    string
  status:      'pending' | 'approved' | 'canceled' | 'declined' | 'refunded'
  description: string
  payment_url: string
  created_at:  string
}

interface CreateTransactionParams {
  amount:      number
  description: string
  customer: {
    firstname: string
    lastname:  string
    email:     string
    phone_number?: { number: string; country: string }
  }
  callback_url: string
  metadata?:    Record<string, string>
}

// ─────────────────────────────────────────────────────────────────────────────
// Créer une transaction de paiement
// ─────────────────────────────────────────────────────────────────────────────

export async function createFedaPayTransaction(
  params: CreateTransactionParams
): Promise<FedaPayTransaction> {
  if (!FEDAPAY_SECRET_KEY) {
    throw new Error('FEDAPAY_SECRET_KEY non configurée — ajoutez-la dans .env')
  }

  const response = await fetch(`${FEDAPAY_BASE_URL}/transactions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${FEDAPAY_SECRET_KEY}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({
      amount:      params.amount,
      currency:    { iso: 'XOF' },
      description: params.description,
      customer:    params.customer,
      callback_url: params.callback_url,
      metadata:    params.metadata ?? {},
    }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(`FedaPay error ${response.status}: ${JSON.stringify(err)}`)
  }

  const data = await response.json()
  return data.v1 ?? data
}

// ─────────────────────────────────────────────────────────────────────────────
// Récupérer une transaction (pour vérification webhook / callback)
// ─────────────────────────────────────────────────────────────────────────────

export async function getFedaPayTransaction(id: number): Promise<FedaPayTransaction> {
  const response = await fetch(`${FEDAPAY_BASE_URL}/transactions/${id}`, {
    headers: { 'Authorization': `Bearer ${FEDAPAY_SECRET_KEY}` },
  })

  if (!response.ok) throw new Error(`FedaPay fetch error ${response.status}`)
  const data = await response.json()
  return data.v1 ?? data
}

// ─────────────────────────────────────────────────────────────────────────────
// Vérifier la signature d'un webhook FedaPay
// ─────────────────────────────────────────────────────────────────────────────

export function verifyFedaPayWebhook(
  payload: string,
  signature: string,
  secret: string
): boolean {
  // FedaPay signe avec HMAC-SHA256
  const crypto = require('crypto')
  const expected = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex')
  return expected === signature
}
