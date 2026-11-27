import axios from 'axios';
import type { AxiosResponse } from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // Send refresh token cookie automatically
});

// A plain client with NO interceptors, used only for the internal refresh call below.
// Using `api` itself here would be self-referential: if the refresh call also 401s
// (e.g. the refresh token was revoked by a password change), that response re-enters
// this same response interceptor recursively. Since `isRefreshing` is already true at
// that point, the recursive call falls into the "queue and wait" branch — but nothing
// ever resolves that queue (the code that would call `processQueue` is the very call
// stuck awaiting this request), so every pending and future request hangs forever.
const refreshClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

// Request interceptor - inject Bearer token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - auto-refresh on 401
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: AxiosResponse) => void;
  reject: (error: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token as any);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status !== 401) {
      return Promise.reject(error);
    }

    if (originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const { data } = await refreshClient.post('/auth/refresh');
        const newToken = data.accessToken;
        localStorage.setItem('accessToken', newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        processQueue(null, newToken);
        return api(originalRequest);
      } catch (err) {
        processQueue(err, null);
        // Refresh token is invalid/expired/revoked (e.g. after a password change) —
        // the session is dead. Clear it and send the user back to login.
        localStorage.removeItem('accessToken');
        localStorage.removeItem('displayName');
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return new Promise((resolve, reject) => {
      failedQueue.push({ resolve, reject });
    }).then((token) => {
      originalRequest.headers.Authorization = `Bearer ${token}`;
      return api(originalRequest);
    });
  }
);

export default api;