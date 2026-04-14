// packages/utils/src/email.ts
// Service d'envoi d'emails avec Nodemailer
// En dev : utilise Ethereal (emails de test visibles sur https://ethereal.email)
// En prod : configurer SMTP_HOST, SMTP_USER, SMTP_PASS dans .env

import nodemailer from 'nodemailer'

let transporter: nodemailer.Transporter | null = null

async function getTransporter(): Promise<nodemailer.Transporter> {
  if (transporter) return transporter

  // Dev sans SMTP configuré → créer un compte Ethereal automatiquement
  if (!process.env.SMTP_USER || process.env.SMTP_USER === '') {
    const testAccount = await nodemailer.createTestAccount()
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    })
    console.log('📧 Email dev (Ethereal) — voir les emails sur https://ethereal.email')
    console.log(`   Login: ${testAccount.user} / ${testAccount.pass}`)
  } else {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT ?? '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  }

  return transporter
}

interface EmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail(opts: EmailOptions): Promise<void> {
  try {
    const t = await getTransporter()
    const info = await t.sendMail({
      from: `"${process.env.EMAIL_FROM_NAME ?? 'Acadix'}" <${process.env.EMAIL_FROM ?? 'noreply@acadix.bj'}>`,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    })
    if (process.env.NODE_ENV === 'development') {
      console.log(`📧 Email envoyé → ${opts.to}`)
      const url = nodemailer.getTestMessageUrl(info)
      if (url) console.log(`   Prévisualiser : ${url}`)
    }
  } catch (err) {
    console.error('Erreur envoi email:', err)
    // Ne pas faire planter le serveur si l'email échoue
  }
}

// ── Templates emails ─────────────────────────────────────────────────────────

export function templateTeacherInvitation(data: {
  school_name: string
  teacher_name: string
  email: string
  password: string
  login_url: string
}): { subject: string; html: string } {
  return {
    subject: `Vos identifiants Acadix — ${data.school_name}`,
    html: `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F6F3;font-family:Sora,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:40px 20px;">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E5E3DF;">
        <!-- Header -->
        <tr><td style="background:#1B4F6B;padding:32px 40px;text-align:center;">
          <div style="font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;">Acadix</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.5);margin-top:4px;">Plateforme académique digitale</div>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:40px;">
          <h2 style="margin:0 0 16px;font-size:20px;color:#1A1917;">Bienvenue, ${data.teacher_name} 👋</h2>
          <p style="margin:0 0 24px;color:#6B7280;font-size:14px;line-height:1.7;">
            L'établissement <strong style="color:#1A1917;">${data.school_name}</strong> vous a créé un compte professeur sur Acadix.
          </p>
          <!-- Identifiants -->
          <div style="background:#F7F6F3;border-radius:12px;padding:24px;margin-bottom:24px;">
            <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Vos identifiants de connexion</p>
            <table width="100%" cellpadding="4">
              <tr>
                <td style="font-size:13px;color:#6B7280;width:100px;">Email</td>
                <td style="font-size:13px;color:#1A1917;font-family:monospace;">${data.email}</td>
              </tr>
              <tr>
                <td style="font-size:13px;color:#6B7280;">Mot de passe</td>
                <td style="font-size:13px;color:#C85C38;font-family:monospace;font-weight:600;">${data.password}</td>
              </tr>
            </table>
          </div>
          <div style="background:#FFF3E0;border-radius:8px;padding:12px 16px;margin-bottom:24px;">
            <p style="margin:0;font-size:12px;color:#E65100;">⚠️ Changez votre mot de passe lors de votre première connexion.</p>
          </div>
          <a href="${data.login_url}" style="display:inline-block;background:#1B4F6B;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:14px;font-weight:600;">
            Accéder à la plateforme →
          </a>
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:24px 40px;border-top:1px solid #E5E3DF;text-align:center;">
          <p style="margin:0;font-size:12px;color:#9CA3AF;">© 2025 Acadix · Fabriqué au Bénin 🇧🇯</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  }
}

export function templateStudentInvitation(data: {
  school_name: string
  student_name: string
  email: string
  password: string
  class_name: string
  login_url: string
}): { subject: string; html: string } {
  return {
    subject: `Tes identifiants Acadix — ${data.school_name}`,
    html: `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#F7F6F3;font-family:Sora,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:40px 20px;">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E5E3DF;">
        <tr><td style="background:#C85C38;padding:32px 40px;text-align:center;">
          <div style="font-size:24px;font-weight:700;color:#ffffff;">Acadix</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.6);margin-top:4px;">Plateforme académique digitale</div>
        </td></tr>
        <tr><td style="padding:40px;">
          <h2 style="margin:0 0 16px;font-size:20px;color:#1A1917;">Bienvenue, ${data.student_name} 🎓</h2>
          <p style="margin:0 0 8px;color:#6B7280;font-size:14px;line-height:1.7;">
            Tu as été inscrit(e) à <strong style="color:#1A1917;">${data.school_name}</strong> dans la classe <strong style="color:#C85C38;">${data.class_name}</strong>.
          </p>
          <p style="margin:0 0 24px;color:#6B7280;font-size:14px;">Tu peux dès maintenant accéder à tes cours, examens et devoirs.</p>
          <div style="background:#F7F6F3;border-radius:12px;padding:24px;margin-bottom:24px;">
            <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Tes identifiants</p>
            <table width="100%" cellpadding="4">
              <tr>
                <td style="font-size:13px;color:#6B7280;width:100px;">Email</td>
                <td style="font-size:13px;color:#1A1917;font-family:monospace;">${data.email}</td>
              </tr>
              <tr>
                <td style="font-size:13px;color:#6B7280;">Mot de passe</td>
                <td style="font-size:13px;color:#C85C38;font-family:monospace;font-weight:600;">${data.password}</td>
              </tr>
            </table>
          </div>
          <a href="${data.login_url}" style="display:inline-block;background:#C85C38;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:14px;font-weight:600;">
            Accéder à la plateforme →
          </a>
        </td></tr>
        <tr><td style="padding:24px 40px;border-top:1px solid #E5E3DF;text-align:center;">
          <p style="margin:0;font-size:12px;color:#9CA3AF;">© 2025 Acadix · Fabriqué au Bénin 🇧🇯</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  }
}

export function templateAdminInvitation(data: {
  school_name: string
  admin_name: string
  email: string
  password: string
  role_name: string
  login_url: string
}): { subject: string; html: string } {
  return {
    subject: `Accès administration Acadix — ${data.school_name}`,
    html: `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#F7F6F3;font-family:Sora,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:40px 20px;">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E5E3DF;">
        <tr><td style="background:#1A1917;padding:32px 40px;text-align:center;">
          <div style="font-size:24px;font-weight:700;color:#ffffff;">Acadix</div>
        </td></tr>
        <tr><td style="padding:40px;">
          <h2 style="margin:0 0 16px;font-size:20px;color:#1A1917;">Accès administration créé</h2>
          <p style="margin:0 0 24px;color:#6B7280;font-size:14px;line-height:1.7;">
            Un accès de type <strong style="color:#1A1917;">${data.role_name}</strong> vous a été attribué dans <strong>${data.school_name}</strong>.
          </p>
          <div style="background:#F7F6F3;border-radius:12px;padding:24px;margin-bottom:24px;">
            <table width="100%" cellpadding="4">
              <tr>
                <td style="font-size:13px;color:#6B7280;width:100px;">Email</td>
                <td style="font-size:13px;color:#1A1917;font-family:monospace;">${data.email}</td>
              </tr>
              <tr>
                <td style="font-size:13px;color:#6B7280;">Mot de passe</td>
                <td style="font-size:13px;color:#1B4F6B;font-family:monospace;font-weight:600;">${data.password}</td>
              </tr>
            </table>
          </div>
          <a href="${data.login_url}" style="display:inline-block;background:#1B4F6B;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:14px;font-weight:600;">
            Accéder →
          </a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Template bulletin PDF
// ─────────────────────────────────────────────────────────────────────────────

export function templateBulletinReady(data: {
  school_name: string
  student_name: string
  term: string
  academic_year: string
  general_average: number
  rank: number
  total_students: number
  bulletin_url: string
  login_url: string
}): { subject: string; html: string } {
  const mention =
    data.general_average >= 16 ? 'Très bien' :
    data.general_average >= 14 ? 'Bien' :
    data.general_average >= 12 ? 'Assez bien' :
    data.general_average >= 10 ? 'Passable' : 'Insuffisant'

  const mentionColor =
    data.general_average >= 14 ? '#2E7D32' :
    data.general_average >= 10 ? '#F57C00' : '#C62828'

  return {
    subject: `Bulletin ${data.term} disponible — ${data.student_name}`,
    html: `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F6F3;font-family:Sora,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:40px 20px;">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E5E3DF;">
        <tr><td style="background:#1B4F6B;padding:32px 40px;text-align:center;">
          <div style="font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;">Acadix</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.5);margin-top:4px;">Plateforme académique digitale</div>
        </td></tr>
        <tr><td style="padding:40px;">
          <h2 style="margin:0 0 8px;font-size:20px;color:#1A1917;">Bulletin ${data.term} disponible</h2>
          <p style="margin:0 0 24px;color:#6B7280;font-size:14px;line-height:1.7;">
            Bonjour, le bulletin de <strong style="color:#1A1917;">${data.student_name}</strong> pour
            l'année <strong>${data.academic_year}</strong> est disponible.
          </p>
          <!-- Résumé résultats -->
          <div style="background:#F7F6F3;border-radius:12px;padding:24px;margin-bottom:24px;text-align:center;">
            <div style="font-size:36px;font-weight:700;color:${mentionColor};margin-bottom:4px;">
              ${data.general_average.toFixed(2)}<span style="font-size:18px;color:#9CA3AF;">/20</span>
            </div>
            <div style="font-size:14px;font-weight:600;color:${mentionColor};margin-bottom:8px;">${mention}</div>
            <div style="font-size:13px;color:#6B7280;">
              Rang : <strong style="color:#1A1917;">${data.rank}</strong> sur ${data.total_students} élèves
            </div>
          </div>
          <div style="text-align:center;margin-bottom:24px;">
            <a href="${data.bulletin_url}"
              style="display:inline-block;background:#1B4F6B;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:14px;font-weight:600;margin-right:12px;">
              Télécharger le bulletin PDF
            </a>
          </div>
          <div style="text-align:center;">
            <a href="${data.login_url}" style="font-size:13px;color:#6B7280;text-decoration:underline;">
              Accéder à la plateforme
            </a>
          </div>
        </td></tr>
        <tr><td style="padding:24px 40px;border-top:1px solid #E5E3DF;text-align:center;">
          <p style="margin:0;font-size:12px;color:#9CA3AF;">
            © 2025 Acadix · ${data.school_name} · Fabriqué au Bénin 🇧🇯
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  }
}
