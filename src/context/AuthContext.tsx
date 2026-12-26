import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { PREVIEW_SESSION_KEY } from '@/lib/localDatabase';
import { resolveUserRole, type UserRole } from '@/types/auth';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isConfigured: boolean;
  isPreviewMode: boolean;
  role: UserRole;
  isAdmin: boolean;
  enterPreviewMode: (role?: UserRole) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PREVIEW_USERS: Record<UserRole, User> = {
  user: {
    id: 'preview-farmer-local',
    email: 'petani.demo@agrobiostore.local',
    user_metadata: { callsign: 'Petani Demo' },
    app_metadata: { role: 'user' },
  } as unknown as User,
  admin: {
    id: 'preview-admin-local',
    email: 'admin.demo@agrobiostore.local',
    user_metadata: { callsign: 'Admin Demo' },
    app_metadata: { role: 'admin' },
  } as unknown as User,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Role preview lokal disimpan di AsyncStorage agar sesi & peran tetap bertahan setelah app restart.
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);

  useEffect(() => {
    let mounted = true;

    if (!supabase) {
      AsyncStorage.getItem(PREVIEW_SESSION_KEY)
        .then((raw) => {
          if (!mounted) return;
          if (raw === 'admin' || raw === 'user') {
            setPreviewRole(raw);
          }
        })
        .catch((error: unknown) => {
          console.warn('Gagal memulihkan sesi preview lokal:', error);
        })
        .finally(() => {
          if (mounted) setIsLoading(false);
        });
      return () => {
        mounted = false;
      };
    }

    let receivedAuthEvent = false;

    // Dengarkan perubahan login/logout dan refresh token dari Supabase.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      receivedAuthEvent = true;
      setSession(nextSession);
      setPreviewRole(null);
      setIsLoading(false);
    });

    // Pulihkan sesi persisten yang sebelumnya disimpan melalui SecureStore.
    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!mounted || receivedAuthEvent) return;
        if (error) console.warn('Gagal memulihkan sesi:', error.message);
        setSession(data.session);
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (!mounted || receivedAuthEvent) return;
        console.warn('Gagal membaca sesi AgrobioStore:', error);
        setSession(null);
        setIsLoading(false);
      });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const enterPreviewMode = useCallback((role: UserRole = 'user') => {
    // Hanya aktif bila file .env Supabase belum dikonfigurasi pada perangkat demo.
    if (isSupabaseConfigured) return;
    setPreviewRole(role);
    void AsyncStorage.setItem(PREVIEW_SESSION_KEY, role).catch((error: unknown) => {
      console.warn('Gagal menyimpan sesi preview lokal:', error);
    });
  }, []);

  const signOut = useCallback(async () => {
    if (previewRole) {
      setPreviewRole(null);
      await AsyncStorage.removeItem(PREVIEW_SESSION_KEY).catch((error: unknown) => {
        console.warn('Gagal menghapus sesi preview lokal:', error);
      });
      return;
    }
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, [previewRole]);

  const value = useMemo<AuthContextValue>(() => {
    const activeUser = session?.user ?? (previewRole ? PREVIEW_USERS[previewRole] : null);
    // Role cloud berasal dari app_metadata (server-side), bukan user_metadata.
    const role: UserRole = previewRole ?? resolveUserRole(session?.user?.app_metadata?.role);

    return {
      user: activeUser,
      session,
      isLoading,
      isConfigured: isSupabaseConfigured,
      isPreviewMode: previewRole !== null,
      role,
      isAdmin: role === 'admin',
      enterPreviewMode,
      signOut,
    };
  }, [session, isLoading, previewRole, enterPreviewMode, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return context;
}
