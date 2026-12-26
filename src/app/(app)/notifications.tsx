import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, type Href } from 'expo-router';
import { COLORS, styles } from '@/constants/styles';
import { useAuth } from '@/context/AuthContext';
import { useNotificationCenter } from '@/context/NotificationContext';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';
import {
  cancelSpecificScheduledNotification,
  ensureNotificationChannelAndPermission,
  listActiveScheduledNotifications,
  scheduleDailyGardenReminder,
} from '@/services/notificationService';
import type { AppNotification, ScheduledNotificationItem } from '@/types/notification';

const DAILY_PRESETS = [
  { label: '07:00 Pagi', hour: 7, minute: 0 },
  { label: '12:00 Siang', hour: 12, minute: 0 },
  { label: '17:00 Sore', hour: 17, minute: 0 },
] as const;

const ALLOWED_TARGETS = ['/', '/weather', '/device-hub', '/device-location', '/device-camera', '/device-document', '/cart'];

function iconForScreen(screen: string): string {
  if (screen.startsWith('/weather')) return '🌦️';
  if (screen.startsWith('/cart') || screen.startsWith('/products')) return '🛒';
  if (screen.startsWith('/device')) return '🧰';
  if (screen.startsWith('/admin')) return '🛠️';
  if (screen.startsWith('/notifications')) return '🔔';
  return '🌿';
}

function friendlyError(message: string): string {
  if (message.toLowerCase().includes('notifications') || message.toLowerCase().includes('schema cache')) {
    return 'Inbox notifikasi belum tersedia. Coba lagi beberapa saat.';
  }
  return 'Notifikasi belum bisa dimuat. Periksa koneksi lalu coba lagi.';
}

export default function NotificationCenterScreen() {
  const { isAdmin } = useAuth();
  const {
    notifications,
    notificationsLoading,
    notificationsError,
    unreadCount,
    readIds,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotificationCenter();
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(0);
  const [scheduledQueue, setScheduledQueue] = useState<ScheduledNotificationItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const refreshQueue = useCallback(async () => {
    setScheduledQueue(await listActiveScheduledNotifications());
  }, []);

  useEffect(() => {
    void refreshQueue();
    void refreshNotifications();
  }, [refreshQueue, refreshNotifications]);

  const refreshAll = async () => {
    setRefreshing(true);
    await triggerLightHaptic();
    await Promise.all([refreshQueue(), refreshNotifications()]);
    setRefreshing(false);
  };

  const openNotification = (notification: AppNotification) => {
    markAsRead(notification.id);
    const target = notification.target_screen || '/';
    if (target === '/notifications') return;
    if (ALLOWED_TARGETS.includes(target) || (isAdmin && target === '/admin')) {
      router.push(target as Href);
    } else {
      router.push('/');
    }
  };

  const handleDailyReminder = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Khusus aplikasi mobile', 'Pengingat harian dapat diaktifkan di aplikasi AgrobioStore versi Android/iOS.');
      return;
    }
    const status = await ensureNotificationChannelAndPermission();
    if (!status.granted) {
      await triggerWarningHaptic();
      Alert.alert('Izin Diperlukan', status.reason ?? 'Izinkan notifikasi terlebih dahulu.');
      return;
    }
    const preset = DAILY_PRESETS[selectedPresetIdx];
    await scheduleDailyGardenReminder(preset.hour, preset.minute);
    await refreshQueue();
    await triggerSuccessHaptic();
    Alert.alert('Pengingat Aktif', `Pengingat harian aktif untuk pukul ${preset.label}.`);
  };

  const handleCancelScheduled = async (id: string) => {
    await cancelSpecificScheduledNotification(id);
    await refreshQueue();
    await triggerLightHaptic();
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refreshAll()} tintColor={COLORS.green} />
      }
    >
      <View style={styles.row}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.pageTitle}>Notifikasi</Text>
          <Text style={[styles.muted, { marginTop: 2 }]}>Info promo, pengingat, dan kabar penting dari AgrobioStore.</Text>
        </View>
        {unreadCount > 0 ? (
          <View style={n.unreadChip}>
            <Text style={n.unreadChipText}>{unreadCount} baru</Text>
          </View>
        ) : null}
      </View>

      {/* Inbox */}
      <View style={n.panel}>
        <View style={styles.row}>
          <Text style={n.panelTitle}>Inbox</Text>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {unreadCount > 0 ? (
              <Pressable onPress={markAllAsRead}>
                <Text style={n.linkText}>Tandai semua dibaca</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => void refreshNotifications()}>
              <Text style={n.linkText}>Muat ulang</Text>
            </Pressable>
          </View>
        </View>

        {notificationsLoading && notifications.length === 0 ? (
          <View style={n.centerBox}>
            <ActivityIndicator color={COLORS.green} />
            <Text style={[styles.muted, { marginTop: 8 }]}>Memuat notifikasi...</Text>
          </View>
        ) : notificationsError ? (
          <View style={n.errorBox}>
            <Text style={n.errorTitle}>Notifikasi belum bisa dimuat</Text>
            <Text style={n.errorText}>{friendlyError(notificationsError)}</Text>
            <Pressable onPress={() => void refreshNotifications()} style={{ marginTop: 9 }}>
              <Text style={n.linkText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : notifications.length === 0 ? (
          <View style={n.centerBox}>
            <Text style={{ fontSize: 32, marginBottom: 6 }}>🔔</Text>
            <Text style={n.emptyTitle}>Belum ada notifikasi</Text>
            <Text style={n.emptyText}>Promo, info pesanan, dan pengingat perawatan lahan akan muncul di sini.</Text>
          </View>
        ) : (
          notifications.map(item => (
            <NotificationRow
              key={item.id}
              item={item}
              isUnread={!readIds.includes(item.id)}
              onPress={() => openNotification(item)}
            />
          ))
        )}
      </View>

      {isAdmin ? (
        <View style={[n.panel, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={n.panelTitle}>📣 Kirim Notifikasi</Text>
            <Text style={[styles.muted, { marginTop: 4, fontSize: 12 }]}>
              Sebagai Admin, kamu dapat mengirim notifikasi ke pengguna atau menambahkannya langsung di Supabase.
            </Text>
          </View>
          <Pressable onPress={() => router.push('/admin')} style={n.smallButton}>
            <Text style={n.smallButtonText}>Buka</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Pengingat Harian */}
      <View style={n.panel}>
        <Text style={n.panelTitle}>⏰ Pengingat Harian</Text>
        <Text style={[styles.muted, { marginTop: 4, fontSize: 12 }]}>
          Pilih waktu pengingat untuk mengecek kelembapan tanah, stok pupuk, dan prakiraan cuaca.
        </Text>
        <View style={n.presetRow}>
          {DAILY_PRESETS.map((preset, index) => {
            const active = selectedPresetIdx === index;
            return (
              <Pressable
                key={preset.label}
                onPress={() => {
                  void triggerLightHaptic();
                  setSelectedPresetIdx(index);
                }}
                style={[styles.categoryPill, active && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{preset.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => void handleDailyReminder()} style={[styles.primaryButton, { marginTop: 10 }]}>
          <Text style={styles.primaryButtonText}>Aktifkan Pengingat ({DAILY_PRESETS[selectedPresetIdx].label})</Text>
        </Pressable>

        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={n.queueTitle}>Pengingat Aktif ({scheduledQueue.length})</Text>
          <Pressable onPress={() => void refreshQueue()}>
            <Text style={n.linkText}>Perbarui</Text>
          </Pressable>
        </View>
        {scheduledQueue.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 8, fontSize: 12 }]}>Belum ada pengingat yang aktif.</Text>
        ) : (
          scheduledQueue.map(item => (
            <View key={item.id} style={n.queueItem}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={n.queueItemTitle}>{item.title}</Text>
                {item.body ? <Text style={n.queueItemBody}>{item.body}</Text> : null}
              </View>
              <Pressable onPress={() => void handleCancelScheduled(item.id)} style={n.cancelSmall}>
                <Text style={n.cancelSmallText}>Batalkan</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <Text style={styles.footerNote}>AgrobioStore · Notifikasi dan pengingat lahanmu.</Text>
    </ScrollView>
  );
}

function NotificationRow({
  item,
  isUnread,
  onPress,
}: {
  item: AppNotification;
  isUnread: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[n.inboxItem, isUnread && n.inboxItemUnread]}>
      <View style={n.inboxIconBox}>
        <Text style={n.inboxIcon}>{iconForScreen(item.target_screen)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={n.inboxTitle}>{item.title}</Text>
        <Text style={n.inboxBody}>{item.body}</Text>
        <Text style={n.inboxTime}>{new Date(item.created_at).toLocaleString('id-ID')}</Text>
      </View>
    </Pressable>
  );
}

const n = StyleSheet.create({
  unreadChip: { backgroundColor: COLORS.green, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  unreadChipText: { color: COLORS.white, fontSize: 10.5, fontWeight: '800' },
  panel: {
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 14,
  },
  panelTitle: { color: COLORS.text, fontSize: 16.5, fontWeight: '800' },
  linkText: { color: COLORS.green, fontWeight: '800', fontSize: 11.5 },
  centerBox: { paddingVertical: 24, alignItems: 'center' },
  emptyTitle: { color: COLORS.text, fontWeight: '800', fontSize: 14 },
  emptyText: { color: COLORS.muted, fontSize: 11.5, marginTop: 4, textAlign: 'center', lineHeight: 17 },
  errorBox: { backgroundColor: COLORS.redLight, borderRadius: 11, padding: 12, marginTop: 12 },
  errorTitle: { color: COLORS.red, fontWeight: '800', fontSize: 12 },
  errorText: { color: COLORS.red, fontSize: 11.5, marginTop: 4, lineHeight: 17 },
  inboxItem: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    backgroundColor: COLORS.surface,
  },
  inboxItemUnread: { backgroundColor: COLORS.greenLight, borderColor: '#CDE8D3' },
  inboxIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  inboxIcon: { fontSize: 18 },
  inboxTitle: { color: COLORS.text, fontWeight: '800', fontSize: 13 },
  inboxBody: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 3 },
  inboxTime: { color: COLORS.muted, fontSize: 10, marginTop: 5 },
  smallButton: { backgroundColor: COLORS.green, borderRadius: 11, paddingVertical: 10, paddingHorizontal: 16 },
  smallButtonText: { color: COLORS.white, fontWeight: '800', fontSize: 12 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  queueTitle: { color: COLORS.text, fontWeight: '800', fontSize: 13 },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 11,
    marginTop: 9,
    backgroundColor: COLORS.surface,
  },
  queueItemTitle: { color: COLORS.text, fontWeight: '700', fontSize: 12.5 },
  queueItemBody: { color: COLORS.muted, fontSize: 11, marginTop: 2, lineHeight: 16 },
  cancelSmall: { backgroundColor: COLORS.redLight, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 9 },
  cancelSmallText: { color: COLORS.red, fontWeight: '800', fontSize: 10.5 },
});
