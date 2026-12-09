const configuredUrl: unknown = import.meta.env.VITE_API_URL;

export const API_BASE_URL =
  typeof configuredUrl === 'string' && configuredUrl.trim()
    ? configuredUrl.replace(/\/+$/, '')
    : 'http://127.0.0.1:3001';
