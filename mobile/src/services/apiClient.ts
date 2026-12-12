import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { ApiResponse, AuthResponse } from '../types/api';

const ACCESS_TOKEN_KEY = 'cricmate_access_token';
const REFRESH_TOKEN_KEY = 'cricmate_refresh_token';
const API_URL_STORAGE_KEY = 'cricmate_api_base_url';

export const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Platform.OS === 'web' ? 'http://localhost:8080/api' : 'http://10.0.2.2:8080/api');

let currentBaseUrl = DEFAULT_API_BASE_URL;

export function getApiBaseUrl(): string {
  return currentBaseUrl;
}

export function getWsBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_WS_URL) return process.env.EXPO_PUBLIC_WS_URL;
  return currentBaseUrl.replace(/^http/, 'ws').replace(/\/api\/?$/, '/ws');
}

export async function loadSavedApiBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
  if (saved && saved.trim()) {
    currentBaseUrl = saved.trim();
    apiClient.defaults.baseURL = currentBaseUrl;
  }
  return currentBaseUrl;
}

export async function saveApiBaseUrl(url: string): Promise<void> {
  const cleaned = url.trim().replace(/\/$/, '');
  currentBaseUrl = cleaned;
  apiClient.defaults.baseURL = cleaned;
  await AsyncStorage.setItem(API_URL_STORAGE_KEY, cleaned);
}

export async function saveTokens(accessToken: string, refreshToken: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    await AsyncStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    return;
  }
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
}

export async function getAccessToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(ACCESS_TOKEN_KEY);
  }
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(REFRESH_TOKEN_KEY);
  }
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function clearTokens(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
    await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

export const apiClient = axios.create({
  baseURL: currentBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  config.baseURL = currentBaseUrl;
  const token = await getAccessToken();
  if (token && !config.url?.startsWith('/auth/')) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function flushQueue(err: unknown, token: string | null) {
  pendingQueue.forEach((p) => {
    if (err || !token) p.reject(err);
    else p.resolve(token);
  });
  pendingQueue = [];
}

let onSessionExpiredCallback: (() => void) | null = null;
export function setOnSessionExpired(cb: () => void) {
  onSessionExpiredCallback = cb;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            resolve: (newToken) => {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              resolve(apiClient(originalRequest));
            },
            reject,
          });
        });
      }

      isRefreshing = true;
      try {
        const refreshToken = await getRefreshToken();
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }
        const res = await axios.post<ApiResponse<AuthResponse>>(
          `${currentBaseUrl}/auth/refresh`,
          { refreshToken }
        );
        const { accessToken, refreshToken: nextRefresh } = res.data.data;
        await saveTokens(accessToken, nextRefresh);
        flushQueue(null, accessToken);
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        flushQueue(refreshErr, null);
        await clearTokens();
        if (onSessionExpiredCallback) onSessionExpiredCallback();
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
