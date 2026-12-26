import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/context/AuthContext';
import {
  createNotification,
  fetchNotifications,
  registerPushTokenForUser,
  subscribeToNotifications,
} from '@/services/notificationCenterService';
import {
  ensureNotificationChannelAndPermission,
  registerForPushNotificationsAsync,
  triggerInstantAgroNotification,
} from '@/services/notificationService';
import type {
  AppNotification,
  CreateNotificationInput,
  NotificationLogEntry,
} from '@/types/notification';

const READ_NOTIFICATIONS_KEY = '@agrobiostore/read-notifications';

interface NotificationContextValue {
  expoPushToken: string;
  setExpoPushToken: (token: string) => void;
  eventLogs: NotificationLogEntry[];
  recordNotificationEvent: (entry: NotificationLogEntry) => void;
  pendingRoute: string | null;
  setPendingRoute: (route: string | null) => void;
  notifications: AppNotification[];
  notificationsLoading: boolean;
  notificationsError: string;
  unreadCount: number;
  readIds: string[];
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  sendNotification: (input: CreateNotificationInput) => Promise<AppNotification>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [expoPushToken, setExpoPushToken] = useState<string>('');
  const [eventLogs, setEventLogs] = useState<NotificationLogEntry[]>([]);
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [readIds, setReadIds] = useState<string[]>([]);

  const recordNotificationEvent = useCallback((entry: NotificationLogEntry) => {
    setEventLogs(current => [entry, ...current].slice(0, 12));
  }, []);

  // Muat status baca dari penyimpanan lokal perangkat.
  useEffect(() => {
    AsyncStorage.getItem(READ_NOTIFICATIONS_KEY)
      .then(raw => {
        if (!raw) return;
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setReadIds(parsed.filter((item): item is string => typeof item === 'string').slice(0, 200));
        }
      })
      .catch(() => undefined);
  }, []);

  const persistReadIds = useCallback((next: string[]) => {
    void AsyncStorage.setItem(READ_NOTIFICATIONS_KEY, JSON.stringify(next.slice(0, 200))).catch(() => undefined);
  }, []);

  const markAsRead = useCallback((id: string) => {
    setReadIds(current => {
      if (current.includes(id)) return current;
      const next = [id, ...current].slice(0, 200);
      persistReadIds(next);
      return next;
    });
  }, [persistReadIds]);

  const markAllAsRead = useCallback(() => {
    setReadIds(current => {
      const ids = notifications.map(item => item.id);
      const merged = [...ids, ...current.filter(id => !ids.includes(id))].slice(0, 200);
      persistReadIds(merged);
      return merged;
    });
  }, [notifications, persistReadIds]);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setNotificationsError('');
      return;
    }
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const items = await fetchNotifications();
      setNotifications(items);
    } catch (error: unknown) {
      setNotificationsError(
        error instanceof Error ? error.message : 'Notifikasi gagal dimuat. Coba lagi.',
      );
    } finally {
      setNotificationsLoading(false);
    }
  }, [user]);

  // Muat inbox saat pengguna login.
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setNotificationsError('');
      return;
    }
    void refreshNotifications();
  }, [user, refreshNotifications]);

  // Dengarkan notifikasi baru dari Supabase secara real-time.
  useEffect(() => {
    if (!user) return;
    let active = true;

    const unsubscribe = subscribeToNotifications(incoming => {
      if (!active) return;
      setNotifications(current =>
        current.some(item => item.id === incoming.id)
          ? current
          : [incoming, ...current].slice(0, 80),
      );
      setNotificationsError('');
      recordNotificationEvent({
        id: incoming.id,
        source: 'foreground',
        title: incoming.title,
        body: incoming.body,
        data: { ...(incoming.data ?? {}), screen: incoming.target_screen },
        targetScreen: incoming.target_screen,
        timestamp: new Date().toLocaleTimeString('id-ID'),
      });

      if (Platform.OS !== 'web') {
        void (async () => {
          const permission = await ensureNotificationChannelAndPermission();
          if (!permission.granted) return;
          await triggerInstantAgroNotification(incoming.title, incoming.body, {
            screen: incoming.target_screen,
            notificationId: incoming.id,
          });
        })().catch(() => undefined);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, recordNotificationEvent]);

  // Daftarkan token push perangkat ke Supabase (khusus Android/iOS).
  useEffect(() => {
    if (!user || Platform.OS === 'web') return;
    let active = true;

    void (async () => {
      try {
        const permission = await ensureNotificationChannelAndPermission();
        if (!active || !permission.granted) return;
        const result = await registerForPushNotificationsAsync();
        if (!active || !result.token) return;
        setExpoPushToken(result.token);
        await registerPushTokenForUser(result.token, Platform.OS).catch(() => undefined);
      } catch {
        // Token push opsional; notifikasi dalam aplikasi tetap berjalan lewat realtime.
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  const sendNotification = useCallback(async (input: CreateNotificationInput) => {
    const created = await createNotification(input);
    setNotifications(current =>
      current.some(item => item.id === created.id) ? current : [created, ...current].slice(0, 80),
    );
    return created;
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter(item => !readIds.includes(item.id)).length,
    [notifications, readIds],
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      expoPushToken,
      setExpoPushToken,
      eventLogs,
      recordNotificationEvent,
      pendingRoute,
      setPendingRoute,
      notifications,
      notificationsLoading,
      notificationsError,
      unreadCount,
      readIds,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      sendNotification,
    }),
    [
      expoPushToken,
      eventLogs,
      recordNotificationEvent,
      pendingRoute,
      notifications,
      notificationsLoading,
      notificationsError,
      unreadCount,
      readIds,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      sendNotification,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationCenter() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotificationCenter harus digunakan di dalam NotificationProvider');
  }
  return context;
}
