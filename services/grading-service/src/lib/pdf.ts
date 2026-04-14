// services/grading-service/src/lib/pdf.ts
// Génération des bulletins PDF avec PDFKit + upload S3

import PDFDocument from 'pdfkit'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'

const s3 = new S3Client({ region: process.env.AWS_REGION ?? 'af-south-1' })
const S3_BUCKET = process.env.S3_BUCKET ?? 'acadix-files-dev'

// ─────────────────────────────────────────────────────────────────────────────
// PDF Generation
// ─────────────────────────────────────────────────────────────────────────────

interface BulletinData {
  student: { id: string; first_name: string; last_name: string; email: string }
  class: { name: string; level: string }
  term: string
  academic_year: string
  grades: Array<{
    subject: { name: string; code: string | null; coefficient: number }
    value: number
    max_value: number
    type: string
    comment?: string | null
  }>
  general_average: number
  rank: number
  total_students: number
  principal_comment?: string
  teacher_comment?: string
}

export async function generateBulletinPdf(data: BulletinData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 })
    const buffers: Buffer[] = []

    doc.on('data', (chunk: Buffer) => buffers.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(buffers)))
    doc.on('error', reject)

    // ── En-tête ──────────────────────────────────────────────────────────────
    doc
      .rect(0, 0, doc.page.width, 100)
      .fill('#1B4F6B')

    doc
      .fillColor('white')
      .fontSize(22)
      .font('Helvetica-Bold')
      .text('ACADIX', 50, 30)

    doc
      .fontSize(11)
      .font('Helvetica')
      .text('Plateforme académique digitale — Bénin', 50, 58)

    doc
      .fontSize(14)
      .font('Helvetica-Bold')
      .text(`BULLETIN DE NOTES — ${data.term} · ${data.academic_year}`, 50, 78, { align: 'right' })

    doc.y = 120

    // ── Info étudiant ─────────────────────────────────────────────────────────
    doc
      .rect(50, doc.y, doc.page.width - 100, 60)
      .fill('#F7F6F3')

    doc
      .fillColor('#1C1917')
      .fontSize(13)
      .font('Helvetica-Bold')
      .text(`${data.student.last_name.toUpperCase()} ${data.student.first_name}`, 60, doc.y + 10)

    doc
      .fontSize(11)
      .font('Helvetica')
      .fillColor('#57534E')
      .text(`Classe : ${data.class.name}`, 60, doc.y + 30)
      .text(`Rang : ${data.rank} / ${data.total_students}`, 300, doc.y, { continued: false })

    doc.y += 80

    // ── Tableau des notes ─────────────────────────────────────────────────────
    const tableTop = doc.y
    const colWidths = { subject: 180, coef: 50, note: 70, noteSur: 70, appr: 130 }
    const rowH = 24

    // Header du tableau
    doc.rect(50, tableTop, doc.page.width - 100, rowH).fill('#1B4F6B')
    doc.fillColor('white').fontSize(10).font('Helvetica-Bold')

    doc.text('Matière', 55, tableTop + 7)
    doc.text('Coef.', 55 + colWidths.subject, tableTop + 7, { width: colWidths.coef, align: 'center' })
    doc.text('Note /20', 55 + colWidths.subject + colWidths.coef, tableTop + 7, { width: colWidths.note, align: 'center' })
    doc.text('Mention', 55 + colWidths.subject + colWidths.coef + colWidths.note, tableTop + 7, { width: colWidths.appr, align: 'center' })

    let currentY = tableTop + rowH

    // Trier par nom de matière
    const sortedGrades = [...data.grades].sort((a, b) => a.subject.name.localeCompare(b.subject.name))

    sortedGrades.forEach((grade, i) => {
      const isEven = i % 2 === 0
      doc.rect(50, currentY, doc.page.width - 100, rowH).fill(isEven ? '#FAFAF9' : 'white')

      const mention = getMention(grade.value)
      const mentionColor = getMentionColor(grade.value)

      doc.fillColor('#1C1917').fontSize(10).font('Helvetica')
      doc.text(grade.subject.name, 55, currentY + 7)
      doc.text(String(grade.subject.coefficient), 55 + colWidths.subject, currentY + 7, { width: colWidths.coef, align: 'center' })

      // Coloriser la note
      doc.fillColor(grade.value >= 10 ? '#2E7D32' : '#C62828')
      doc.font('Helvetica-Bold')
      doc.text(`${grade.value.toFixed(2)}`, 55 + colWidths.subject + colWidths.coef, currentY + 7, { width: colWidths.note, align: 'center' })

      doc.fillColor(mentionColor).font('Helvetica')
      doc.text(mention, 55 + colWidths.subject + colWidths.coef + colWidths.note, currentY + 7, { width: colWidths.appr, align: 'center' })

      // Bordure
      doc.strokeColor('#E8E6E1').lineWidth(0.5)
      doc.moveTo(50, currentY + rowH).lineTo(doc.page.width - 50, currentY + rowH).stroke()

      currentY += rowH
    })

    // Ligne de moyenne générale
    currentY += 6
    doc.rect(50, currentY, doc.page.width - 100, 32).fill('#1B4F6B')
    doc.fillColor('white').fontSize(12).font('Helvetica-Bold')
    doc.text('MOYENNE GÉNÉRALE', 55, currentY + 9)
    doc.fontSize(14)
    doc.text(`${data.general_average.toFixed(2)} / 20`, 55 + colWidths.subject + colWidths.coef, currentY + 7, {
      width: colWidths.note + colWidths.appr,
      align: 'right',
    })

    currentY += 50

    // ── Commentaires ──────────────────────────────────────────────────────────
    if (data.principal_comment || data.teacher_comment) {
      doc.rect(50, currentY, doc.page.width - 100, 1).fill('#E8E6E1')
      currentY += 12

      doc.fillColor('#57534E').fontSize(11).font('Helvetica-Bold').text('Observations :', 55, currentY)
      currentY += 16

      if (data.principal_comment) {
        doc.fontSize(10).font('Helvetica').fillColor('#1C1917')
        doc.text(`Direction : ${data.principal_comment}`, 55, currentY, { width: doc.page.width - 110 })
        currentY += 24
      }

      if (data.teacher_comment) {
        doc.fontSize(10).font('Helvetica').fillColor('#1C1917')
        doc.text(`Enseignant : ${data.teacher_comment}`, 55, currentY, { width: doc.page.width - 110 })
      }
    }

    // ── Pied de page ──────────────────────────────────────────────────────────
    const footerY = doc.page.height - 60
    doc.rect(0, footerY, doc.page.width, 60).fill('#F7F6F3')
    doc.fillColor('#A9A59E').fontSize(9).font('Helvetica')
    doc.text(
      `Document généré le ${new Date().toLocaleDateString('fr-FR')} par Acadix · acadix.bj`,
      50, footerY + 22, { align: 'center', width: doc.page.width - 100 }
    )

    doc.end()
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// S3 Upload
// ─────────────────────────────────────────────────────────────────────────────

export async function uploadBulletinToS3(buffer: Buffer, key: string): Promise<string> {
  await s3.send(new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: 'application/pdf',
    ServerSideEncryption: 'AES256',
    Metadata: {
      generated_at: new Date().toISOString(),
      app: 'acadix-grading-service',
    },
  }))

  // Retourner URL CloudFront ou S3 pre-signed selon config
  const cdnBase = process.env.CDN_BASE_URL ?? `https://${S3_BUCKET}.s3.amazonaws.com`
  return `${cdnBase}/${key}`
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function getMention(note: number): string {
  if (note >= 16) return 'Très bien'
  if (note >= 14) return 'Bien'
  if (note >= 12) return 'Assez bien'
  if (note >= 10) return 'Passable'
  return 'Insuffisant'
}

function getMentionColor(note: number): string {
  if (note >= 14) return '#2E7D32'
  if (note >= 10) return '#F57C00'
  return '#C62828'
}
