import { create } from 'zustand';
import type { ThemeName } from '../api/types';

const STORAGE_KEY = 'sr_theme';

function readStoredTheme(): ThemeName | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'day' || value === 'night' ? value : null;
  } catch {
    return null;
  }
}

function detectInitialTheme(): ThemeName {
  const stored = readStoredTheme();
  if (stored) return stored;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'night';
  }
  return 'day';
}

/** 切换 html[data-theme],CSS 变量整站联动 */
export function applyThemeToDocument(theme: ThemeName): void {
  document.documentElement.dataset.theme = theme;
}

async function pushThemeToServer(theme: ThemeName): Promise<void> {
  try {
    await fetch('/api/auth/theme', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme }),
    });
  } catch {
    // 未登录或网络异常时静默忽略:主题已保存在本地
  }
}

interface ThemeState {
  theme: ThemeName;
  hasLocalPref: () => boolean;
  setTheme: (theme: ThemeName, opts?: { persist?: boolean; sync?: boolean }) => void;
  toggleTheme: () => void;
  syncToServer: () => void;
  adoptServerPref: (pref: string | null | undefined) => void;
}

const initialTheme: ThemeName = typeof window !== 'undefined' ? detectInitialTheme() : 'day';
if (typeof window !== 'undefined') applyThemeToDocument(initialTheme);

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,

  hasLocalPref: () => readStoredTheme() !== null,

  setTheme: (theme, opts = {}) => {
    const { persist = true, sync = true } = opts;
    applyThemeToDocument(theme);
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        // 隐私模式下 localStorage 可能不可用,忽略
      }
    }
    set({ theme });
    if (sync) void pushThemeToServer(theme);
  },

  toggleTheme: () => {
    get().setTheme(get().theme === 'day' ? 'night' : 'day');
  },

  syncToServer: () => {
    void pushThemeToServer(get().theme);
  },

  adoptServerPref: (pref) => {
    if (pref !== 'day' && pref !== 'night') return;
    applyThemeToDocument(pref);
    set({ theme: pref });
  },
}));
