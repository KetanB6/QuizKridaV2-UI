import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_BASE || `http://${window.location.hostname}:8080`
const AI_BASE = import.meta.env.VITE_AI_BASE || `http://${window.location.hostname}:8081`

// Authenticated client (Staff/Admin)
export const authApi = axios.create({ baseURL: API_BASE })
authApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('qk_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
authApi.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('qk_token')
      localStorage.removeItem('qk_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// Public client (no JWT — student play flow)
export const publicApi = axios.create({ baseURL: API_BASE })

// AI generation service
export const aiApi = axios.create({
  baseURL: AI_BASE,
  headers: {
    'X-API-KEY': 'Haisenberg'
  }
})

export { API_BASE, AI_BASE }

// ─── Auth ───────────────────────────────────────────────────────────────
export const apiLogin = (data) => authApi.post('/api/v2/public/auth/login', data)
export const apiMemberLogin = (data) => publicApi.post('/api/v2/public/member/login', data)

// ─── Play (Public) ──────────────────────────────────────────────────────
export const apiLoadQuiz = (data) => publicApi.post('/api/v2/public/play', data)
export const apiAttendance = (data) => publicApi.post('/api/v2/public/play/attendance', data)
export const apiGetSection = (quizId, section) =>
  publicApi.get(`/api/v2/public/play/${quizId}/${section}`)
export const apiSubmitQuiz = (data) => publicApi.post('/api/v2/public/play/submit', data)
export const apiLeaveEvent = (data) => publicApi.post('/api/v2/public/play/leave-event', data).catch(() => {})

// ─── Dashboard ──────────────────────────────────────────────────────────
export const apiDashboard = (email) => authApi.get('/api/v2/dashboard', { params: { email } })
export const apiSwitchQuiz = (quizId) => authApi.get(`/api/v2/dashboard/switch/${quizId}`)
export const apiPreviewQuiz = (quizId) => authApi.get(`/api/v2/dashboard/preview/${quizId}`)
export const apiGetResults = (quizId) => authApi.get(`/api/v2/dashboard/result/${quizId}`)
export const apiDeleteQuiz = (quizId) => authApi.delete(`/api/v2/dashboard/delete/${quizId}`)
export const apiResetResult = (quizId) => authApi.delete(`/api/v2/dashboard/delete/result/${quizId}`)
export const apiDeleteSingleResult = (srNo) =>
  authApi.delete(`/api/v2/dashboard/delete/single/result/${srNo}`)
export const apiLiveAttendance = (quizId) =>
  authApi.get(`/api/v2/dashboard/live/attendance/${quizId}`)

// ─── Create Test ─────────────────────────────────────────────────────────
export const apiCreateQuiz = (data) => authApi.post('/api/v2/create', data)
export const apiSaveQuestions = (questions) => authApi.post('/api/v2/questions', questions)
export const apiEditQuiz = (data) => authApi.put('/api/v2/dashboard/edit', data)
export const apiUploadImage = (file) => {
  const fd = new FormData()
  fd.append('file', file)
  return authApi.post('/api/v2/uploads', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

// ─── Question Bank ───────────────────────────────────────────────────────
export const apiBankTopics = () => authApi.get('/api/v2/bank/list/topic')
export const apiBankQuestions = (topicId, page) =>
  authApi.get(`/api/v2/bank/list/questions/${topicId}/${page}`)
export const apiBankSaveTopic = (data) => authApi.post('/api/v2/bank/save/topic', data)
export const apiBankSaveQuestions = (data) => authApi.post('/api/v2/bank/save/questions', data)
export const apiBankDeleteTopic    = (topicId) => authApi.delete(`/api/v2/bank/delete/${topicId}`)
export const apiBankDeleteQuestion = (qno)     => authApi.delete(`/api/v2/bank/delete/${qno}`)

// ─── Admin ────────────────────────────────────────────────────────────────
export const apiStaffList = () => authApi.get('/api/v2/admin/list/staff')
export const apiAdminList = () => authApi.get('/api/v2/admin/list/self')
export const apiDeleteUser = (email) => authApi.delete('/api/v2/admin/staff/delete', { params: { email } })
export const apiDeleteUserAccount = () => authApi.delete('/api/v2/user/delete/account')
export const apiSendResults = (quizId) => authApi.get(`/api/v2/admin/result/email/${quizId}`)
export const apiRegister = (data) => authApi.post('/api/v2/public/admin/register', data)

// Members
export const apiMembersList = (batch) =>
  authApi.get('/api/v2/admin/members', { params: { batch } })
export const apiRegisterMember = (data) => authApi.post('/api/v2/admin/member/register', data)
export const apiActivateMember = (email) =>
  authApi.get('/api/v2/admin/member/activate', { params: { email } })
export const apiDeactivateMember = (email) =>
  authApi.get('/api/v2/admin/member/deactivate', { params: { email } })
export const apiChangeBatch = (newBatch, email) =>
  authApi.get(`/api/v2/admin/member/change/batch/${newBatch}`, { params: { email } })
export const apiDeleteMember = (email) =>
  authApi.delete('/api/v2/admin/member/delete', { params: { email } })
export const apiBatches = () =>  authApi.get('/api/v2/admin/batches')

// ─── Image Gallery (Admin) ────────────────────────────────────────────────
export const apiImageList        = ()     => authApi.get('/api/v2/uploads/images')
export const apiDeleteImage = (path) => authApi.delete(`/api/v2/uploads/delete/image?path=${path}`)
export const apiDeleteAllImages  = ()     => authApi.delete('/api/v2/uploads/delete/images')

// ─── AI ───────────────────────────────────────────────────────────────────
export const apiGenerateQuestions = (topic, count = 10, language = 'english', difficulty = 'hard') =>
  aiApi.post('/api/v1/Generate', { topic, count, language, difficulty })

export const getErrorMessage = (err) =>
  err?.response?.data?.message ||
  err?.response?.data ||
  err?.message ||
  'Something went wrong'
