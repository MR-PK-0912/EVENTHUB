import axios from 'axios'

// If VITE_API_BASE is set (e.g., https://events.vjstartup.com), use it.
// Otherwise default to the current origin so requests like '/api/...'
// go to `${origin}/api/...` without duplicating '/api'.
const base = import.meta.env.VITE_API_BASE || (typeof window !== 'undefined' ? window.location.origin : '')
export const api = axios.create({ baseURL: base })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token')
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Payment verification endpoints
export const paymentApi = {
  // Get all payment verifications
  getVerifications: () => api.get('/api/payments/verifications'),

  // Get all registrations with payment status
  getRegistrations: () => api.get('/api/payments/registrations'),

  // Upload payment verification file
  uploadFile: (formData) => api.post('/api/payments/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),

  // Approve a payment verification
  approve: (id) => api.post(`/api/payments/approve/${id}`),

  // Reject a payment verification
  reject: (id) => api.post(`/api/payments/reject/${id}`)
}
