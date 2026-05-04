import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://medicare-production-6ba2.up.railway.app/api';
const SERVER_ORIGIN = API_BASE_URL.replace('/api', '');

const getApiBaseUrl = () => API_BASE_URL;

/** Returns the server origin without /api (e.g. http://192.168.x.x:5000) */
export const getServerOrigin = () => SERVER_ORIGIN;

/** Builds a full server URL for a given path (e.g. /uploads/photo.jpg) */
export const buildServerUrl = (path = '') => {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const origin = getServerOrigin();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${origin}${normalizedPath}`;
};

const axiosInstance = axios.create({
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// ── Request interceptor ────────────────────────────────────────────────────────
// Sets baseURL dynamically, attaches stored JWT token, and removes Content-Type for FormData
axiosInstance.interceptors.request.use(
  async (config) => {
    config.baseURL = getApiBaseUrl();

    // Always attach the latest access token from storage if not already set
    if (!config.headers['Authorization']) {
      const token = await AsyncStorage.getItem('accessToken');
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }

    if (config.data instanceof FormData) {
      config.headers['Content-Type'] = 'multipart/form-data';
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor ───────────────────────────────────────────────────────
// Handles 401 → token refresh → retry. Each screen handles its own error UI.
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Auto-refresh access token on 401, then retry once
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = await AsyncStorage.getItem('refreshToken');
        if (!refreshToken) throw new Error('No refresh token');

        const apiBase = getApiBaseUrl();
        const response = await axios.post(`${apiBase}/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefreshToken } = response.data;

        await AsyncStorage.setItem('accessToken', accessToken);
        await AsyncStorage.setItem('refreshToken', newRefreshToken);

        axiosInstance.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;

        return axiosInstance(originalRequest);
      } catch (refreshError) {
        await AsyncStorage.removeItem('accessToken');
        await AsyncStorage.removeItem('refreshToken');
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;