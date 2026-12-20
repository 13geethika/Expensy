import { create } from 'zustand';

import { clearSessionToken, readSessionToken, writeSessionToken } from '@/services/session';

interface AuthState {
  ready: boolean;
  token: string | null;
  restoreError: string | null;
  restore: () => Promise<void>;
  setToken: (token: string) => Promise<void>;
  clear: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  ready: false,
  token: null,
  restoreError: null,
  restore: async () => {
    if (get().ready) return;
    try {
      const token = await readSessionToken();
      set({ token, ready: true, restoreError: null });
    } catch (error) {
      set({
        token: null,
        ready: true,
        restoreError: error instanceof Error ? error.message : 'Secure session storage is unavailable.',
      });
    }
  },
  setToken: async (token) => {
    await writeSessionToken(token);
    set({ token, ready: true, restoreError: null });
  },
  clear: async () => {
    try {
      await clearSessionToken();
    } finally {
      set({ token: null, ready: true, restoreError: null });
    }
  },
}));
