import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

function readCookie(name) {
  const prefix = `${name}=`;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length));
    }
  }
  return null;
}

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get' && method !== 'head' && method !== 'options') {
    const csrfToken = readCookie('csrf_token');
    if (csrfToken) {
      config.headers['x-csrf-token'] = csrfToken;
    }
  }

  const activeOrgId = localStorage.getItem('eam_org_id');
  if (activeOrgId) {
    config.headers['x-organization-id'] = activeOrgId;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const errorMsg = err.response?.data?.message || err.message || 'An unexpected error occurred';
    if (err.response?.status === 401) {
      localStorage.removeItem('eam_token');
      localStorage.removeItem('eam_org_id');
      window.dispatchEvent(new CustomEvent('eam:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export default api;
