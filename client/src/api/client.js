const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'bteup_hub_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function buildMaterialPdfUrl(materialId, { preview = false, download = false } = {}) {
  const token = getToken();
  const params = new URLSearchParams();
  if (download) params.set('mode', 'download');
  if (token) params.set('token', token);
  const path = preview ? `/api/v1/materials/${materialId}/preview` : `/api/v1/materials/${materialId}/file`;
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

export function buildScreenshotUrl(orderId) {
  const token = getToken();
  return `${API_BASE}/api/v1/admin/orders/${orderId}/screenshot${token ? `?token=${encodeURIComponent(token)}` : ''}`;
}

export const api = {
  getMeta: () => request('/api/v1/public/meta'),

  login: (payload) => request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/api/v1/auth/me'),
  updateProfile: (payload) => request('/api/v1/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  getMaterials: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'ALL') {
        qs.set(k, String(v));
      }
    });
    const query = qs.toString();
    return request(`/api/v1/materials${query ? `?${query}` : ''}`);
  },
  getMaterialDetail: (idOrSlug) => request(`/api/v1/materials/${encodeURIComponent(idOrSlug)}`),

  checkoutMaterial: (materialId) =>
    request('/api/v1/orders/checkout', { method: 'POST', body: JSON.stringify({ materialId }) }),
  submitUpiPayment: (orderId, formData) =>
    request(`/api/v1/orders/${orderId}/submit-upi`, { method: 'POST', body: formData }),
  verifyRazorpay: (orderId, payload) =>
    request(`/api/v1/orders/${orderId}/verify-razorpay`, { method: 'POST', body: JSON.stringify(payload) }),
  getMyOrders: () => request('/api/v1/orders/my'),

  adminGetStats: () => request('/api/v1/admin/stats'),
  adminGetMaterials: () => request('/api/v1/admin/materials'),
  adminCreateMaterial: (formData) =>
    request('/api/v1/admin/materials', { method: 'POST', body: formData }),
  adminUpdateMaterial: (id, formData) =>
    request(`/api/v1/admin/materials/${id}`, { method: 'PUT', body: formData }),
  adminDeleteMaterial: (id) => request(`/api/v1/admin/materials/${id}`, { method: 'DELETE' }),
  adminGetOrders: (status = 'ALL') =>
    request(`/api/v1/admin/orders${status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminUpdateOrder: (id, payload) =>
    request(`/api/v1/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminGetSettings: () => request('/api/v1/admin/settings'),
  adminSaveSettings: (payload) =>
    request('/api/v1/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }),
};
