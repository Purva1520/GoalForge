import axios from 'axios';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 60000,
  // Custom header is part of the server's CSRF defence.
  headers: { 'X-Requested-With': 'GoalForge' },
});

/** Normalised error with a user-friendly message. */
export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

http.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response) {
      const { status, data } = err.response;
      const e = data?.error ?? {};
      if (status === 401 && !err.config.url.startsWith('/auth/')) onUnauthorized();
      return Promise.reject(
        new ApiError(e.message ?? 'Request failed', { status, code: e.code, details: e.details }),
      );
    }
    if (err.code === 'ECONNABORTED') {
      return Promise.reject(
        new ApiError('The request timed out. Please try again.', { code: 'TIMEOUT' }),
      );
    }
    return Promise.reject(
      new ApiError('Cannot reach the GoalForge server. Check your connection.', {
        code: 'NETWORK',
      }),
    );
  },
);

const data = (p) => p.then((r) => r.data);

export const api = {
  auth: {
    me: () => data(http.get('/auth/me')),
    login: (body) => data(http.post('/auth/login', body)),
    register: (body) => data(http.post('/auth/register', body)),
    logout: () => data(http.post('/auth/logout')),
    updateMe: (body) => data(http.patch('/users/me', body)),
  },
  goals: {
    list: (params) => data(http.get('/goals', { params })),
    get: (id) => data(http.get(`/goals/${id}`)),
    create: (body) => data(http.post('/goals', body)),
    update: (id, body) => data(http.patch(`/goals/${id}`, body)),
    remove: (id) => data(http.delete(`/goals/${id}`)),
    addTask: (id, body) => data(http.post(`/goals/${id}/tasks`, body)),
    previewAdaptation: (id, body) => data(http.post(`/goals/${id}/adaptation/preview`, body)),
    applyAdaptation: (id, body) => data(http.post(`/goals/${id}/adaptation/apply`, body)),
  },
  tasks: {
    list: (params) => data(http.get('/tasks', { params })),
    today: () => data(http.get('/tasks/today')),
    update: (id, body) => data(http.patch(`/tasks/${id}`, body)),
    remove: (id) => data(http.delete(`/tasks/${id}`)),
    breakdown: (id) => data(http.post(`/tasks/${id}/breakdown`)),
  },
  ai: {
    status: () => data(http.get('/ai/status')),
    generateRoadmap: (body) => data(http.post('/ai/generate-roadmap', body)),
  },
  analytics: {
    overview: () => data(http.get('/analytics/overview')),
    activity: () => data(http.get('/analytics/activity')),
  },
};
