// src/lib/api.ts
import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// Inject token on every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('acadix-auth')
      if (stored) {
        const { state } = JSON.parse(stored)
        if (state?.token) {
          config.headers.Authorization = `Bearer ${state.token}`
        }
        if (state?.user?.school?.id) {
          config.headers['X-Tenant-Id'] = state.user.school.id
        }
      }
    } catch {}
  }
  return config
})

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('acadix-auth')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// ── Auth endpoints ────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  register: (data: {
    email: string; password: string; first_name: string
    last_name: string; school_name: string; school_subdomain: string
  }) => api.post('/auth/register', data),
}

// ── School / Academic endpoints ───────────────────────────────────────────────
export const schoolApi = {
  getStats: (id: string) => api.get(`/schools/${id}/stats`),
}

export const classApi = {
  list: (params?: any) => api.get('/classes', { params }),
  get: (id: string) => api.get(`/classes/${id}`),
  create: (data: any) => api.post('/classes', data),
}

export const subjectApi = {
  list: (params?: any) => api.get('/subjects', { params }),
}

export const userApi = {
  list: (params?: any) => api.get('/users', { params }),
  create: (data: any) => api.post('/users', data),
  update: (id: string, data: any) => api.patch(`/users/${id}`, data),
}

// ── Exam endpoints ────────────────────────────────────────────────────────────
export const examApi = {
  list: (params?: any) => api.get('/exams', { params }),
  get: (id: string) => api.get(`/exams/${id}`),
  create: (data: any) => api.post('/exams', data),
  results: (id: string) => api.get(`/exams/${id}/results`),
  startSession: (exam_id: string) => api.post('/sessions/start', { exam_id }),
  saveAnswers: (session_id: string, answers: any) => api.put(`/sessions/${session_id}/answers`, { answers }),
  submit: (session_id: string) => api.post(`/sessions/${session_id}/submit`),
  mySessions: () => api.get('/sessions/my'),
}

// ── Grade endpoints ───────────────────────────────────────────────────────────
export const gradeApi = {
  list: (params?: any) => api.get('/grades', { params }),
  create: (data: any) => api.post('/grades', data),
  bulkCreate: (data: any) => api.post('/grades/bulk', data),
  averages: (student_id: string, params?: any) => api.get(`/grades/averages/${student_id}`, { params }),
  classRanking: (class_id: string, params?: any) => api.get(`/grades/class-ranking/${class_id}`, { params }),
}

export const bulletinApi = {
  list: (params?: any) => api.get('/bulletins', { params }),
  generate: (data: any) => api.post('/bulletins/generate', data),
}

// ── Assignment endpoints ──────────────────────────────────────────────────────
export const assignmentApi = {
  list: (params?: any) => api.get('/assignments', { params }),
  get: (id: string) => api.get(`/assignments/${id}`),
  create: (data: any) => api.post('/assignments', data),
  submit: (data: FormData) => api.post('/submissions', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  submissions: (assignment_id: string) => api.get(`/submissions/assignment/${assignment_id}`),
  gradeSubmission: (id: string, data: any) => api.patch(`/submissions/${id}/grade`, data),
}

// ── Messaging endpoints ───────────────────────────────────────────────────────
export const channelApi = {
  list: () => api.get('/channels'),
  get: (id: string) => api.get(`/channels/${id}`),
  messages: (channel_id: string, params?: any) => api.get(`/messages/channel/${channel_id}`, { params }),
  sendMessage: (data: any) => api.post('/messages', data),
}

export const notificationApi = {
  list: () => api.get('/notifications'),
  readAll: () => api.patch('/notifications/read-all'),
}
