import { create } from 'zustand';
import { api } from '../api/client';
import type { AvatarConfig, AvatarData, MeResponse, StudySession, User } from '../api/types';
import { useThemeStore } from './themeStore';

interface AuthState {
  user: User | null;
  avatar: AvatarConfig | null;
  activeSession: StudySession | null;
  initialized: boolean;
  fetchMe: () => Promise<void>;
  login: (identifier: string, password: string, rememberMe: boolean) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  saveAvatar: (config: AvatarConfig) => Promise<AvatarConfig>;
  setActiveSession: (session: StudySession | null) => void;
}

/** 登录成功后同步主题偏好:本地有选择则上推服务器,否则采用服务器偏好 */
function applyThemeAfterLogin(user: User): void {
  const themeStore = useThemeStore.getState();
  if (themeStore.hasLocalPref()) themeStore.syncToServer();
  else themeStore.adoptServerPref(user.themePref);
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  avatar: null,
  activeSession: null,
  initialized: false,

  fetchMe: async () => {
    try {
      const data = await api<MeResponse>('/api/auth/me');
      set({
        user: data.user,
        avatar: data.avatar?.config ?? null,
        activeSession: data.activeSession,
        initialized: true,
      });
      if (data.user) applyThemeAfterLogin(data.user);
    } catch {
      set({ initialized: true });
    }
  },

  login: async (identifier, password, rememberMe) => {
    await api('/api/auth/login', { method: 'POST', body: { identifier, password, rememberMe } });
    await get().fetchMe();
  },

  register: async (username, email, password) => {
    await api('/api/auth/register', { method: 'POST', body: { username, email, password } });
    await get().fetchMe();
  },

  logout: async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // 退出失败也清空本地登录态
    }
    set({ user: null, avatar: null, activeSession: null });
  },

  saveAvatar: async (config) => {
    const data = await api<{ avatar: AvatarData }>('/api/avatar', { method: 'PUT', body: { config } });
    set({ avatar: data.avatar.config });
    return data.avatar.config;
  },

  setActiveSession: (session) => set({ activeSession: session }),
}));
