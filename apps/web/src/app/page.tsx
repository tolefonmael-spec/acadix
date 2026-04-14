import Link from 'next/link'

const FEATURES = [
  {
    icon: '📝',
    title: 'Examens en ligne sécurisés',
    desc: 'QCM, questions ouvertes, oraux. Surveillance anti-triche en temps réel avec détection de changement d\'onglet et actions suspectes.',
  },
  {
    icon: '📊',
    title: 'Notes & bulletins PDF',
    desc: 'Saisie des notes par matière, calcul automatique des moyennes pondérées, génération et envoi des bulletins par email en un clic.',
  },
  {
    icon: '👥',
    title: 'Gestion complète des classes',
    desc: 'Élèves, professeurs, matières, emplois du temps. Permissions granulaires pour chaque membre de l\'administration.',
  },
  {
    icon: '💬',
    title: 'Messagerie intégrée',
    desc: 'Canaux de classe, annonces, messages directs. Communication fluide entre professeurs, élèves et administration.',
  },
  {
    icon: '🔐',
    title: 'Rôles personnalisables',
    desc: 'Directeur, secrétaire, censeur, surveillant — créez les rôles de votre établissement avec les permissions exactes.',
  },
  {
    icon: '📱',
    title: 'Accès partout',
    desc: 'Interface web responsive, accessible depuis n\'importe quel appareil. Aucune installation requise.',
  },
]

const PLANS = [
  {
    id: 'STARTER',
    name: 'Starter',
    price: '15 000',
    desc: 'Idéal pour les petits établissements',
    max_students: 150,
    storage: '5 Go',
    highlight: false,
    features: [
      'Gestion classes & matières',
      'Examens QCM en ligne',
      'Notes & bulletins PDF',
      'Messagerie de classe',
      'Support email',
    ],
  },
  {
    id: 'PRO',
    name: 'Pro',
    price: '35 000',
    desc: 'Pour les lycées et collèges en croissance',
    max_students: 500,
    storage: '20 Go',
    highlight: true,
    features: [
      'Tout Starter inclus',
      'Surveillance anti-triche avancée',
      'Questions ouvertes & oraux',
      'Correction manuelle des copies',
      'Statistiques & classements',
      'Support prioritaire',
    ],
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise',
    price: 'Sur devis',
    desc: 'Universités & grands groupes scolaires',
    max_students: null,
    storage: 'Illimité',
    highlight: false,
    features: [
      'Tout Pro inclus',
      'Élèves illimités',
      'Stockage illimité',
      'SLA garanti 99,9%',
      'Onboarding personnalisé',
      'Support dédié 24/7',
    ],
  },
]

const TESTIMONIALS = [
  {
    name: 'Directeur, Lycée Privé de Cotonou',
    quote: 'La génération des bulletins nous prenait 3 jours. Avec Acadix, c\'est fait en 10 minutes pour toute l\'école.',
    initials: 'DC',
  },
  {
    name: 'Professeur de Mathématiques',
    quote: 'Mes étudiants passent les contrôles depuis chez eux. Le système de surveillance me prévient en temps réel.',
    initials: 'PM',
  },
  {
    name: 'Secrétaire de direction',
    quote: 'Inscrire un élève, lui envoyer ses identifiants, l\'affecter à une classe — tout ça en moins d\'une minute.',
    initials: 'SD',
  },
]

export default function LandingPage() {
  return (
    <div style={{ fontFamily: 'Sora, system-ui, sans-serif', background: '#F7F6F3', color: '#1C1917' }}>

      {/* ── Navbar ─────────────────────────────────────────────────────────── */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(247,246,243,0.92)', backdropFilter: 'blur(12px)',
        borderBottom: '1px solid #E8E6E1',
      }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: '#1B4F6B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>A</span>
            </div>
            <span style={{ fontWeight: 700, fontSize: 18, letterSpacing: '-0.3px' }}>Acadix</span>
            <span style={{ fontSize: 11, color: '#A9A59E', marginLeft: 4 }}>🇧🇯</span>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Link href="/login" style={{
              padding: '8px 18px', borderRadius: 8, fontSize: 14, fontWeight: 500,
              color: '#57534E', textDecoration: 'none', border: '1px solid #E8E6E1',
              background: '#fff',
            }}>
              Connexion
            </Link>
            <Link href="/register" style={{
              padding: '8px 18px', borderRadius: 8, fontSize: 14, fontWeight: 600,
              background: '#1B4F6B', color: '#fff', textDecoration: 'none',
            }}>
              Essai gratuit 30 jours
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '80px 24px 64px', textAlign: 'center' }}>
        <div style={{
          display: 'inline-block', padding: '6px 14px', borderRadius: 99,
          background: 'rgba(27,79,107,0.08)', color: '#1B4F6B',
          fontSize: 13, fontWeight: 500, marginBottom: 24,
        }}>
          Plateforme SaaS académique — Fabriqué au Bénin 🇧🇯
        </div>
        <h1 style={{
          fontSize: 'clamp(32px, 5vw, 56px)', fontWeight: 700,
          lineHeight: 1.15, letterSpacing: '-1px',
          color: '#1C1917', maxWidth: 760, margin: '0 auto 20px',
        }}>
          Digitalisez votre établissement scolaire en{' '}
          <span style={{ color: '#C85C38' }}>une heure</span>
        </h1>
        <p style={{
          fontSize: 18, color: '#57534E', lineHeight: 1.7,
          maxWidth: 560, margin: '0 auto 36px',
        }}>
          Examens en ligne, notes, bulletins PDF, messagerie, surveillance anti-triche.
          Tout ce dont votre école a besoin, sans installation.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/register" style={{
            padding: '14px 32px', borderRadius: 10, fontSize: 15, fontWeight: 600,
            background: '#1B4F6B', color: '#fff', textDecoration: 'none',
          }}>
            Commencer gratuitement →
          </Link>
          <a href="#plans" style={{
            padding: '14px 32px', borderRadius: 10, fontSize: 15, fontWeight: 500,
            background: '#fff', color: '#1C1917', textDecoration: 'none',
            border: '1px solid #E8E6E1',
          }}>
            Voir les tarifs
          </a>
        </div>
        <p style={{ fontSize: 13, color: '#A9A59E', marginTop: 16 }}>
          30 jours gratuits · Aucune carte bancaire requise · Annulation à tout moment
        </p>
      </section>

      {/* ── Stats ──────────────────────────────────────────────────────────── */}
      <section style={{ background: '#1B4F6B', padding: '40px 24px' }}>
        <div style={{
          maxWidth: 900, margin: '0 auto',
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 32,
          textAlign: 'center',
        }}>
          {[
            { value: '< 1h', label: 'Pour onboarder votre école' },
            { value: '100%', label: 'Web — aucune installation' },
            { value: '30j',  label: 'D\'essai gratuit offerts' },
            { value: '24/7', label: 'Accès depuis n\'importe où' },
          ].map(s => (
            <div key={s.label}>
              <div style={{ fontSize: 32, fontWeight: 700, color: '#F5A623', marginBottom: 6 }}>{s.value}</div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)' }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Fonctionnalités ────────────────────────────────────────────────── */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '72px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2 style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.5px', marginBottom: 12 }}>
            Tout ce qu'il faut pour gérer votre école
          </h2>
          <p style={{ fontSize: 16, color: '#57534E', maxWidth: 480, margin: '0 auto' }}>
            Une plateforme complète, pensée pour les établissements béninois et ouest-africains.
          </p>
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 20,
        }}>
          {FEATURES.map(f => (
            <div key={f.title} style={{
              background: '#fff', borderRadius: 14, padding: '24px',
              border: '1px solid #E8E6E1',
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: 10, fontSize: 20,
                background: 'rgba(27,79,107,0.07)', display: 'flex',
                alignItems: 'center', justifyContent: 'center', marginBottom: 14,
              }}>
                {f.icon}
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{f.title}</h3>
              <p style={{ fontSize: 14, color: '#57534E', lineHeight: 1.65, margin: 0 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Témoignages ────────────────────────────────────────────────────── */}
      <section style={{ background: '#fff', padding: '64px 24px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <h2 style={{ textAlign: 'center', fontSize: 28, fontWeight: 700, marginBottom: 40, letterSpacing: '-0.3px' }}>
            Ce qu'ils en disent
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
            {TESTIMONIALS.map(t => (
              <div key={t.name} style={{
                background: '#F7F6F3', borderRadius: 14, padding: '24px',
                border: '1px solid #E8E6E1',
              }}>
                <p style={{ fontSize: 15, lineHeight: 1.7, color: '#3C3836', marginBottom: 20, fontStyle: 'italic' }}>
                  "{t.quote}"
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%',
                    background: '#1B4F6B', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 600,
                  }}>
                    {t.initials}
                  </div>
                  <span style={{ fontSize: 13, color: '#57534E', fontWeight: 500 }}>{t.name}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Plans ──────────────────────────────────────────────────────────── */}
      <section id="plans" style={{ maxWidth: 1100, margin: '0 auto', padding: '72px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2 style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.5px', marginBottom: 12 }}>
            Tarifs simples et transparents
          </h2>
          <p style={{ fontSize: 16, color: '#57534E' }}>En FCFA · Facturation mensuelle · Annulation libre</p>
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 20, alignItems: 'start',
        }}>
          {PLANS.map(p => (
            <div key={p.id} style={{
              background: '#fff', borderRadius: 16, padding: '28px',
              border: p.highlight ? '2px solid #1B4F6B' : '1px solid #E8E6E1',
              position: 'relative',
            }}>
              {p.highlight && (
                <div style={{
                  position: 'absolute', top: -13, left: '50%', transform: 'translateX(-50%)',
                  background: '#1B4F6B', color: '#fff', fontSize: 12, fontWeight: 600,
                  padding: '4px 14px', borderRadius: 99,
                }}>
                  Le plus populaire
                </div>
              )}
              <div style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{p.name}</h3>
                <p style={{ fontSize: 13, color: '#A9A59E', margin: 0 }}>{p.desc}</p>
              </div>
              <div style={{ marginBottom: 24 }}>
                <span style={{ fontSize: 32, fontWeight: 700, color: '#1C1917' }}>
                  {p.price}
                </span>
                {p.id !== 'ENTERPRISE' && (
                  <span style={{ fontSize: 14, color: '#A9A59E', marginLeft: 4 }}>FCFA / mois</span>
                )}
              </div>
              <div style={{ marginBottom: 24, display: 'flex', gap: 16, fontSize: 13, color: '#57534E' }}>
                <span>👥 {p.max_students ? `${p.max_students} élèves max` : 'Illimité'}</span>
                <span>💾 {p.storage}</span>
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 28px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {p.features.map(f => (
                  <li key={f} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14, color: '#3C3836' }}>
                    <span style={{ color: '#2E7D32', flexShrink: 0, marginTop: 1 }}>✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link href={p.id === 'ENTERPRISE' ? 'mailto:contact@acadix.bj' : '/register'} style={{
                display: 'block', textAlign: 'center', padding: '12px',
                borderRadius: 10, fontSize: 14, fontWeight: 600, textDecoration: 'none',
                background: p.highlight ? '#1B4F6B' : '#F7F6F3',
                color: p.highlight ? '#fff' : '#1C1917',
                border: p.highlight ? 'none' : '1px solid #E8E6E1',
              }}>
                {p.id === 'ENTERPRISE' ? 'Nous contacter' : 'Démarrer gratuitement'}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA final ──────────────────────────────────────────────────────── */}
      <section style={{
        background: '#1B4F6B', padding: '64px 24px', textAlign: 'center',
      }}>
        <h2 style={{ fontSize: 32, fontWeight: 700, color: '#fff', marginBottom: 16, letterSpacing: '-0.3px' }}>
          Prêt à digitaliser votre école ?
        </h2>
        <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.7)', marginBottom: 32, maxWidth: 460, margin: '0 auto 32px' }}>
          Créez votre compte en 2 minutes. Votre établissement sera opérationnel aujourd'hui.
        </p>
        <Link href="/register" style={{
          display: 'inline-block', padding: '14px 36px', borderRadius: 10,
          fontSize: 15, fontWeight: 600, background: '#F5A623',
          color: '#1C1917', textDecoration: 'none',
        }}>
          Commencer l'essai gratuit →
        </Link>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', marginTop: 14 }}>
          30 jours gratuits · Sans carte bancaire
        </p>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer style={{ background: '#1C1917', padding: '32px 24px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <div style={{ width: 24, height: 24, borderRadius: 6, background: '#1B4F6B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 11 }}>A</span>
          </div>
          <span style={{ color: '#fff', fontWeight: 600, fontSize: 15 }}>Acadix</span>
        </div>
        <p style={{ fontSize: 13, color: '#57534E', margin: 0 }}>
          © 2025 Acadix · Fabriqué au Bénin 🇧🇯 · Tous droits réservés
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginTop: 12 }}>
          {['contact@acadix.bj', 'Mentions légales', 'CGU'].map(l => (
            <span key={l} style={{ fontSize: 12, color: '#57534E' }}>{l}</span>
          ))}
        </div>
      </footer>

    </div>
  )
}
