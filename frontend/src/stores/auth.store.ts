import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserProfile } from '@/api/types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfile | null;
  setSession: (payload: { accessToken: string; refreshToken: string; user: UserProfile }) => void;
  setUser: (user: UserProfile | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setSession: ({ accessToken, refreshToken, user }) => set({ accessToken, refreshToken, user }),
      setUser: (user) => set({ user }),
      clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
    }),
    { name: 'aether-auth' },
  ),
);

export function isAdminUser(user: UserProfile | null): boolean {
  if (!user) return false;
  return (
    user.roles.includes('super_admin') ||
    user.roles.includes('store_manager') ||
    user.permissions.includes('dashboard:read')
  );
}
