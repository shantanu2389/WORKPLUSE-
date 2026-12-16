import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

export const AUTH_STORAGE_KEYS = {
  accessToken: 'accessToken',
  user: 'authUser',
  organizations: 'authOrganizations',
  activeOrganizationId: 'activeOrganizationId',
} as const;

export const AUTH_UNAUTHORIZED_EVENT = 'workpluse:unauthorized';

export function clearAuthStorage() {
  localStorage.removeItem(AUTH_STORAGE_KEYS.accessToken);
  localStorage.removeItem(AUTH_STORAGE_KEYS.user);
  localStorage.removeItem(AUTH_STORAGE_KEYS.organizations);
  localStorage.removeItem(AUTH_STORAGE_KEYS.activeOrganizationId);
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_STORAGE_KEYS.accessToken);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const activeOrganizationId = localStorage.getItem(
    AUTH_STORAGE_KEYS.activeOrganizationId,
  );
  if (activeOrganizationId) {
    config.headers['x-organization-id'] = activeOrganizationId;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url ?? '');
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt) {
      clearAuthStorage();
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    }

    return Promise.reject(error);
  },
);
