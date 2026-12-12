import { create } from 'zustand';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  loadSavedApiBaseUrl,
  saveTokens,
  setOnSessionExpired,
} from '../services/apiClient';
import { authApi, notificationApi, userApi } from '../services/endpoints';
import { User } from '../types/api';

interface AuthState {
  user: User | null;
  initialized: boolean;
  isAuthenticated: boolean;
  unreadNotifications: number;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (body: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    role?: string;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  initialized: false,
  isAuthenticated: false,
  unreadNotifications: 0,

  bootstrap: async () => {
    setOnSessionExpired(() => {
      set({ user: null, isAuthenticated: false, unreadNotifications: 0 });
    });
    await loadSavedApiBaseUrl();
    try {
      const token = await getAccessToken();
      if (!token) {
        set({ initialized: true, isAuthenticated: false, user: null });
        return;
      }
      const me = await userApi.me();
      set({ user: me, isAuthenticated: true, initialized: true });
      await get().refreshUnreadCount();
    } catch {
      await clearTokens();
      set({ user: null, isAuthenticated: false, initialized: true });
    }
  },

  login: async (email, password) => {
    const res = await authApi.login({ email, password });
    await saveTokens(res.accessToken, res.refreshToken);
    set({ user: res.user, isAuthenticated: true, initialized: true });
    await get().refreshUnreadCount();
  },

  register: async (body) => {
    const res = await authApi.register(body);
    await saveTokens(res.accessToken, res.refreshToken);
    set({ user: res.user, isAuthenticated: true, initialized: true });
    await get().refreshUnreadCount();
  },

  refreshProfile: async () => {
    const me = await userApi.me();
    set({ user: me });
  },

  refreshUnreadCount: async () => {
    try {
      const { unreadCount } = await notificationApi.unreadCount();
      set({ unreadNotifications: unreadCount });
    } catch {
      // Ignore transient network errors
    }
  },

  logout: async () => {
    try {
      const rt = await getRefreshToken();
      await authApi.logout(rt);
    } catch {
      // Always clear local session even if server unreachable
    }
    await clearTokens();
    set({ user: null, isAuthenticated: false, unreadNotifications: 0 });
  },
}));
