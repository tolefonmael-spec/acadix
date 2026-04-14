// packages/shared-types/index.ts
// Types TypeScript partagés sur toute la plateforme Acadix

// ─── ENUMS ────────────────────────────────────────────────────────────────────

export type UserRole = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';

export type ExamType = 'QCM' | 'OPEN_QUESTIONS' | 'MIXED' | 'ORAL';

export type SessionStatus = 
  | 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' 
  | 'AUTO_SUBMITTED' | 'SUSPENDED';

export type ProctoringEventType = 
  | 'TAB_SWITCH' | 'FOCUS_LOSS' | 'COPY_ATTEMPT' | 'PASTE_ATTEMPT'
  | 'FULLSCREEN_EXIT' | 'DEVTOOLS_OPEN' | 'RIGHT_CLICK' 
  | 'KEYBOARD_SHORTCUT' | 'SCREENSHOT_ATTEMPT' | 'SUSPICIOUS_ACTIVITY';

export type AssignmentType = 'HOMEWORK' | 'PROJECT' | 'EXPOSE' | 'PRACTICAL';

export type GradeType = 'HOMEWORK' | 'QUIZ' | 'MIDTERM' | 'FINAL' | 'PROJECT' | 'PARTICIPATION';

export type ChannelType = 'CLASS' | 'SUBJECT' | 'ANNOUNCEMENT' | 'DIRECT';

// ─── ENTITÉS PRINCIPALES ──────────────────────────────────────────────────────

export interface School {
  id: string;
  name: string;
  subdomain: string;
  address?: string;
  city?: string;
  country: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  plan_id?: string;
  active: boolean;
  created_at: string;
}

export interface User {
  id: string;
  school_id?: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  avatar_url?: string;
  role: UserRole;
  active: boolean;
  created_at: string;
  // Relations optionnelles
  school?: School;
}

export interface Class {
  id: string;
  school_id: string;
  academic_year_id: string;
  name: string;
  level: string;
  track?: string;
  max_students: number;
  student_count?: number;
}

export interface Subject {
  id: string;
  school_id: string;
  name: string;
  code?: string;
  coefficient: number;
  description?: string;
  teacher?: User;
}

export interface Enrollment {
  id: string;
  student_id: string;
  class_id: string;
  enrolled_at: string;
  student_number?: string;
  student?: User;
  class?: Class;
}

// ─── DEVOIRS ─────────────────────────────────────────────────────────────────

export interface Assignment {
  id: string;
  subject_id: string;
  teacher_id: string;
  title: string;
  description?: string;
  type: AssignmentType;
  due_date: string;
  max_score: number;
  allow_late: boolean;
  file_url?: string;
  created_at: string;
  subject?: Subject;
  teacher?: User;
  submissions_count?: number;
  my_submission?: Submission;
}

export interface Submission {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url?: string;
  content?: string;
  submitted_at: string;
  is_late: boolean;
  status: 'SUBMITTED' | 'GRADED' | 'RETURNED';
  grade?: Grade;
  student?: User;
}

// ─── EXAMENS ─────────────────────────────────────────────────────────────────

export interface Exam {
  id: string;
  subject_id: string;
  teacher_id: string;
  title: string;
  type: ExamType;
  instructions?: string;
  duration_min: number;
  total_points: number;
  opens_at: string;
  closes_at: string;
  shuffle_questions: boolean;
  show_results_immediately: boolean;
  created_at: string;
  subject?: Subject;
  questions?: Question[];
  session?: ExamSession;
}

export interface Question {
  id: string;
  exam_id: string;
  text: string;
  type: 'MCQ' | 'OPEN' | 'TRUE_FALSE';
  points: number;
  order: number;
  explanation?: string;
  file_url?: string;
  options?: Option[];
}

export interface Option {
  id: string;
  question_id: string;
  text: string;
  is_correct?: boolean; // Masqué pour les étudiants
  order: number;
}

export interface ExamSession {
  id: string;
  exam_id: string;
  student_id: string;
  status: SessionStatus;
  started_at?: string;
  submitted_at?: string;
  score?: number;
  exam?: Exam;
  student?: User;
  answers?: Answer[];
  proctoring_summary?: ProctoringLogSummary;
}

export interface Answer {
  id: string;
  session_id: string;
  question_id: string;
  content?: string;
  option_ids: string[];
  points_earned?: number;
  auto_graded: boolean;
  teacher_comment?: string;
}

export interface ProctoringLog {
  id: string;
  session_id: string;
  event_type: ProctoringEventType;
  occurred_at: string;
  metadata?: Record<string, unknown>;
}

export interface ProctoringLogSummary {
  total_events: number;
  by_type: Record<ProctoringEventType, number>;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

// ─── NOTES ET BULLETINS ───────────────────────────────────────────────────────

export interface Grade {
  id: string;
  student_id: string;
  subject_id: string;
  value: number;
  max_value: number;
  coefficient: number;
  type: GradeType;
  term: string;
  comment?: string;
  graded_at: string;
  subject?: Subject;
}

export interface Bulletin {
  id: string;
  student_id: string;
  class_id: string;
  academic_year_id: string;
  term: string;
  general_average: number;
  rank?: number;
  total_students?: number;
  teacher_comment?: string;
  principal_comment?: string;
  pdf_url?: string;
  generated_at: string;
  student?: User;
  grades?: Grade[];
}

// ─── MESSAGERIE ──────────────────────────────────────────────────────────────

export interface Channel {
  id: string;
  class_id?: string;
  name: string;
  type: ChannelType;
  class?: Class;
  last_message?: Message;
  unread_count?: number;
}

export interface Message {
  id: string;
  sender_id: string;
  channel_id: string;
  content: string;
  file_url?: string;
  sent_at: string;
  edited_at?: string;
  sender?: User;
  is_read?: boolean;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  data?: Record<string, unknown>;
  created_at: string;
}

// ─── API RESPONSES ────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
}

// ─── DASHBOARD STATS ──────────────────────────────────────────────────────────

export interface AdminDashboardStats {
  total_students: number;
  total_teachers: number;
  total_classes: number;
  active_exams: number;
  pending_submissions: number;
  bulletins_generated: number;
  average_grade: number;
}

export interface TeacherDashboardStats {
  my_classes: number;
  my_subjects: number;
  pending_corrections: number;
  active_exams: number;
  total_students: number;
}

export interface StudentDashboardStats {
  general_average: number;
  rank?: number;
  completed_assignments: number;
  upcoming_exams: number;
  unread_messages: number;
}
