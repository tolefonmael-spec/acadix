# Acadix — Schéma de Base de Données

## Technologie
- **Base de données** : PostgreSQL 15 (Aurora Serverless v2)
- **ORM** : Prisma
- **Isolation** : Schéma par tenant + Row-Level Security

---

## Schéma Prisma Complet

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─────────────────────────────────────────
// GESTION DES ÉTABLISSEMENTS
// ─────────────────────────────────────────

model School {
  id           String   @id @default(uuid())
  name         String
  subdomain    String   @unique
  address      String?
  city         String?
  country      String   @default("BJ")
  phone        String?
  email        String?
  logo_url     String?
  plan_id      String?
  active       Boolean  @default(true)
  created_at   DateTime @default(now())
  updated_at   DateTime @updatedAt

  users        User[]
  classes      Class[]
  subjects     Subject[]
  academic_years AcademicYear[]
  subscriptions  Subscription[]

  @@map("schools")
}

model AcademicYear {
  id         String   @id @default(uuid())
  school_id  String
  name       String   // "2024-2025"
  start_date DateTime
  end_date   DateTime
  is_current Boolean  @default(false)
  created_at DateTime @default(now())

  school     School   @relation(fields: [school_id], references: [id])
  classes    Class[]

  @@map("academic_years")
}

// ─────────────────────────────────────────
// UTILISATEURS ET RÔLES
// ─────────────────────────────────────────

enum UserRole {
  SUPER_ADMIN
  SCHOOL_ADMIN
  TEACHER
  STUDENT
  PARENT
}

model User {
  id           String   @id @default(uuid())
  school_id    String?
  cognito_sub  String   @unique
  email        String
  first_name   String
  last_name    String
  phone        String?
  avatar_url   String?
  role         UserRole
  active       Boolean  @default(true)
  created_at   DateTime @default(now())
  updated_at   DateTime @updatedAt

  school              School?           @relation(fields: [school_id], references: [id])
  enrollments         Enrollment[]
  teaching_subjects   TeacherSubject[]
  assignments_created Assignment[]
  submissions         Submission[]
  exam_sessions       ExamSession[]
  grades              Grade[]
  messages_sent       Message[]
  notifications       Notification[]

  @@unique([school_id, email])
  @@map("users")
}

// ─────────────────────────────────────────
// STRUCTURE ACADÉMIQUE
// ─────────────────────────────────────────

model Class {
  id               String   @id @default(uuid())
  school_id        String
  academic_year_id String
  name             String   // "Terminale A"
  level            String   // "Terminale"
  track            String?  // "Scientifique", "Littéraire"
  max_students     Int      @default(40)
  created_at       DateTime @default(now())

  school           School       @relation(fields: [school_id], references: [id])
  academic_year    AcademicYear @relation(fields: [academic_year_id], references: [id])
  enrollments      Enrollment[]
  channels         Channel[]
  class_subjects   ClassSubject[]

  @@map("classes")
}

model Subject {
  id          String   @id @default(uuid())
  school_id   String
  name        String
  code        String?
  coefficient Int      @default(1)
  description String?
  created_at  DateTime @default(now())

  school          School          @relation(fields: [school_id], references: [id])
  teacher_subjects TeacherSubject[]
  class_subjects   ClassSubject[]
  assignments      Assignment[]
  exams            Exam[]
  grades           Grade[]

  @@map("subjects")
}

model ClassSubject {
  id         String @id @default(uuid())
  class_id   String
  subject_id String
  teacher_id String?

  class   Class   @relation(fields: [class_id], references: [id])
  subject Subject @relation(fields: [subject_id], references: [id])

  @@unique([class_id, subject_id])
  @@map("class_subjects")
}

model TeacherSubject {
  id         String @id @default(uuid())
  teacher_id String
  subject_id String
  class_id   String?

  teacher User    @relation(fields: [teacher_id], references: [id])
  subject Subject @relation(fields: [subject_id], references: [id])

  @@map("teacher_subjects")
}

model Enrollment {
  id           String   @id @default(uuid())
  student_id   String
  class_id     String
  enrolled_at  DateTime @default(now())
  student_number String?

  student User  @relation(fields: [student_id], references: [id])
  class   Class @relation(fields: [class_id], references: [id])

  @@unique([student_id, class_id])
  @@map("enrollments")
}

// ─────────────────────────────────────────
// DEVOIRS ET RENDUS
// ─────────────────────────────────────────

enum AssignmentType {
  HOMEWORK
  PROJECT
  EXPOSE
  PRACTICAL
}

model Assignment {
  id           String         @id @default(uuid())
  subject_id   String
  teacher_id   String
  title        String
  description  String?
  type         AssignmentType @default(HOMEWORK)
  due_date     DateTime
  max_score    Float          @default(20)
  allow_late   Boolean        @default(false)
  file_url     String?
  created_at   DateTime       @default(now())

  subject     Subject      @relation(fields: [subject_id], references: [id])
  teacher     User         @relation(fields: [teacher_id], references: [id])
  submissions Submission[]

  @@map("assignments")
}

model Submission {
  id           String   @id @default(uuid())
  assignment_id String
  student_id   String
  file_url     String?
  content      String?
  submitted_at DateTime @default(now())
  is_late      Boolean  @default(false)
  status       String   @default("SUBMITTED") // SUBMITTED, GRADED, RETURNED

  assignment Assignment @relation(fields: [assignment_id], references: [id])
  student    User       @relation(fields: [student_id], references: [id])
  grade      Grade?

  @@unique([assignment_id, student_id])
  @@map("submissions")
}

// ─────────────────────────────────────────
// EXAMENS
// ─────────────────────────────────────────

enum ExamType {
  QCM
  OPEN_QUESTIONS
  MIXED
  ORAL
}

model Exam {
  id           String   @id @default(uuid())
  subject_id   String
  teacher_id   String
  title        String
  type         ExamType
  instructions String?
  duration_min Int
  total_points Float    @default(20)
  opens_at     DateTime
  closes_at    DateTime
  shuffle_questions Boolean @default(false)
  show_results_immediately Boolean @default(false)
  created_at   DateTime @default(now())

  subject   Subject    @relation(fields: [subject_id], references: [id])
  questions Question[]
  sessions  ExamSession[]

  @@map("exams")
}

model Question {
  id           String   @id @default(uuid())
  exam_id      String
  text         String
  type         String   // MCQ, OPEN, TRUE_FALSE
  points       Float    @default(1)
  order        Int
  explanation  String?
  file_url     String?

  exam    Exam     @relation(fields: [exam_id], references: [id])
  options Option[]
  answers Answer[]

  @@map("questions")
}

model Option {
  id          String  @id @default(uuid())
  question_id String
  text        String
  is_correct  Boolean @default(false)
  order       Int

  question Question @relation(fields: [question_id], references: [id])

  @@map("options")
}

// ─────────────────────────────────────────
// SESSIONS D'EXAMEN
// ─────────────────────────────────────────

enum SessionStatus {
  NOT_STARTED
  IN_PROGRESS
  SUBMITTED
  AUTO_SUBMITTED
  SUSPENDED
}

model ExamSession {
  id           String        @id @default(uuid())
  exam_id      String
  student_id   String
  status       SessionStatus @default(NOT_STARTED)
  started_at   DateTime?
  submitted_at DateTime?
  score        Float?
  ip_address   String?
  user_agent   String?

  exam             Exam            @relation(fields: [exam_id], references: [id])
  student          User            @relation(fields: [student_id], references: [id])
  answers          Answer[]
  proctoring_logs  ProctoringLog[]

  @@unique([exam_id, student_id])
  @@map("exam_sessions")
}

model Answer {
  id           String  @id @default(uuid())
  session_id   String
  question_id  String
  content      String? // texte pour questions ouvertes
  option_ids   String[] // IDs des options choisies pour QCM
  points_earned Float?
  auto_graded  Boolean @default(false)
  teacher_comment String?

  session  ExamSession @relation(fields: [session_id], references: [id])
  question Question    @relation(fields: [question_id], references: [id])

  @@unique([session_id, question_id])
  @@map("answers")
}

// ─────────────────────────────────────────
// PROCTORING / SURVEILLANCE
// ─────────────────────────────────────────

enum ProctoringEventType {
  TAB_SWITCH
  FOCUS_LOSS
  COPY_ATTEMPT
  PASTE_ATTEMPT
  FULLSCREEN_EXIT
  DEVTOOLS_OPEN
  RIGHT_CLICK
  KEYBOARD_SHORTCUT
  SCREENSHOT_ATTEMPT
  SUSPICIOUS_ACTIVITY
}

model ProctoringLog {
  id          String              @id @default(uuid())
  session_id  String
  event_type  ProctoringEventType
  occurred_at DateTime            @default(now())
  metadata    Json?

  session ExamSession @relation(fields: [session_id], references: [id])

  @@map("proctoring_logs")
}

// ─────────────────────────────────────────
// NOTES ET BULLETINS
// ─────────────────────────────────────────

enum GradeType {
  HOMEWORK
  QUIZ
  MIDTERM
  FINAL
  PROJECT
  PARTICIPATION
}

model Grade {
  id           String    @id @default(uuid())
  student_id   String
  subject_id   String
  submission_id String?  @unique
  session_id   String?
  value        Float
  max_value    Float     @default(20)
  coefficient  Float     @default(1)
  type         GradeType
  term         String    // "T1", "T2", "T3", "S1", "S2"
  comment      String?
  graded_by    String
  graded_at    DateTime  @default(now())

  student    User       @relation(fields: [student_id], references: [id])
  subject    Subject    @relation(fields: [subject_id], references: [id])
  submission Submission? @relation(fields: [submission_id], references: [id])

  @@map("grades")
}

model Bulletin {
  id               String   @id @default(uuid())
  student_id       String
  class_id         String
  academic_year_id String
  term             String
  general_average  Float
  rank             Int?
  total_students   Int?
  teacher_comment  String?
  principal_comment String?
  pdf_url          String?
  generated_at     DateTime @default(now())

  @@map("bulletins")
}

// ─────────────────────────────────────────
// MESSAGERIE
// ─────────────────────────────────────────

enum ChannelType {
  CLASS
  SUBJECT
  ANNOUNCEMENT
  DIRECT
}

model Channel {
  id         String      @id @default(uuid())
  class_id   String?
  name       String
  type       ChannelType
  created_at DateTime    @default(now())

  class    Class?    @relation(fields: [class_id], references: [id])
  messages Message[]

  @@map("channels")
}

model Message {
  id         String   @id @default(uuid())
  sender_id  String
  channel_id String
  content    String
  file_url   String?
  edited_at  DateTime?
  sent_at    DateTime @default(now())
  read_by    String[]

  sender  User    @relation(fields: [sender_id], references: [id])
  channel Channel @relation(fields: [channel_id], references: [id])

  @@map("messages")
}

model Notification {
  id         String   @id @default(uuid())
  user_id    String
  title      String
  body       String
  type       String
  read       Boolean  @default(false)
  data       Json?
  created_at DateTime @default(now())

  user User @relation(fields: [user_id], references: [id])

  @@map("notifications")
}

// ─────────────────────────────────────────
// ABONNEMENTS
// ─────────────────────────────────────────

model Subscription {
  id           String   @id @default(uuid())
  school_id    String
  plan         String   // STARTER, PRO, ENTERPRISE
  status       String   // ACTIVE, SUSPENDED, CANCELLED
  started_at   DateTime
  expires_at   DateTime
  stripe_sub_id String?

  school School @relation(fields: [school_id], references: [id])

  @@map("subscriptions")
}
```

---

## Indexes Recommandés

```sql
-- Performance critique pour les examens
CREATE INDEX idx_exam_sessions_exam_student ON exam_sessions(exam_id, student_id);
CREATE INDEX idx_proctoring_logs_session ON proctoring_logs(session_id, occurred_at);
CREATE INDEX idx_grades_student_subject ON grades(student_id, subject_id, term);
CREATE INDEX idx_messages_channel_sent ON messages(channel_id, sent_at DESC);
CREATE INDEX idx_users_school_role ON users(school_id, role);
CREATE INDEX idx_enrollments_student ON enrollments(student_id);
CREATE INDEX idx_enrollments_class ON enrollments(class_id);
```

---

## Row-Level Security

```sql
-- Activer RLS sur toutes les tables sensibles
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_sessions ENABLE ROW LEVEL SECURITY;

-- Policy: un utilisateur ne voit que les données de son school
CREATE POLICY tenant_isolation ON users
  USING (school_id = current_setting('app.tenant_id')::uuid);
```
