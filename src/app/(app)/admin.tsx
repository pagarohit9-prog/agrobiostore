import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { COLORS, styles } from '@/constants/styles';
import { formatRupiah } from '@/constants/products';
import { useAuth } from '@/context/AuthContext';
import { useNotificationCenter } from '@/context/NotificationContext';
import {
  getAllOrdersForAdmin,
  summarizeOrders,
  updateOrderStatusAsAdmin,
} from '@/services/orderService';
import type { OrderRecord, OrderStatus } from '@/types/order';
import type { NotificationAudience } from '@/types/notification';
import {
  triggerLightHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/services/deviceFeedbackService';

const STATUS_COLORS: Record<OrderStatus, { color: string; background: string }> = {
  Menunggu: { color: '#A56212', background: '#FFF3E4' },
  Diproses: { color: '#1D4ED8', background: '#EEF4FF' },
  Selesai: { color: COLORS.greenDark, background: COLORS.greenLight },
  Dibatalkan: { color: COLORS.red, background: COLORS.redLight },
};

const ORDER_FILTERS: Array<'Semua' | OrderStatus> = ['Semua', 'Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'];

const AUDIENCE_OPTIONS: Array<{ label: string; value: NotificationAudience }> = [
  { label: 'Semua Pengguna', value: 'all' },
  { label: 'Petani', value: 'user' },
  { label: 'Admin', value: 'admin' },
];

const TARGET_OPTIONS = [
  { label: 'Beranda', value: '/' },
  { label: 'Cuaca', value: '/weather' },
  { label: 'Perangkat & Lahan', value: '/device-hub' },
  { label: 'Notifikasi', value: '/notifications' },
];

function nextStatusFor(status: OrderStatus): OrderStatus | null {
  if (status === 'Menunggu') return 'Diproses';
  if (status === 'Diproses') return 'Selesai';
  return null;
}

function nextStatusLabel(status: OrderStatus): string {
  if (status === 'Menunggu') return 'Proses Pesanan';
  if (status === 'Diproses') return 'Selesaikan Pesanan';
  return '';
}

function itemSummary(order: OrderRecord): string {
  if (!Array.isArray(order.items) || order.items.length === 0) return 'Tanpa rincian barang';
  return order.items.map(item => `${item.name} ×${item.quantity}`).join(', ');
}

function itemQuantity(order: OrderRecord): number {
  if (!Array.isArray(order.items)) return 0;
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

export default function AdminScreen() {
  const { user, isAdmin } = useAuth();
  const { sendNotification } = useNotificationCenter();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<'Semua' | OrderStatus>('Semua');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifAudience, setNotifAudience] = useState<NotificationAudience>('all');
  const [notifTarget, setNotifTarget] = useState('/');
  const [sendingNotif, setSendingNotif] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!isAdmin) {
      setOrders([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      setOrders(await getAllOrdersForAdmin());
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Pesanan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const summary = useMemo(() => summarizeOrders(orders), [orders]);
  const filteredOrders = useMemo(
    () => (orderFilter === 'Semua' ? orders : orders.filter(order => order.status === orderFilter)),
    [orders, orderFilter],
  );

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    await triggerLightHaptic();
    await loadOrders();
    setRefreshing(false);
  }, [loadOrders]);

  const changeStatus = async (order: OrderRecord, nextStatus: OrderStatus) => {
    if (busyOrderId) return;
    const previousOrders = orders;
    setBusyOrderId(order.id);
    setOrders(current =>
      current.map(item => (item.id === order.id ? { ...item, status: nextStatus } : item)),
    );

    try {
      const updated = await updateOrderStatusAsAdmin(order.id, nextStatus);
      setOrders(current => current.map(item => (item.id === order.id ? updated : item)));
      await triggerSuccessHaptic();
    } catch (requestError: unknown) {
      setOrders(previousOrders);
      await triggerWarningHaptic();
      Alert.alert(
        'Status gagal diperbarui',
        requestError instanceof Error ? requestError.message : 'Silakan coba lagi.',
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSendNotification = async () => {
    if (sendingNotif) return;
    if (!notifTitle.trim() || !notifBody.trim()) {
      Alert.alert('Lengkapi notifikasi', 'Isi judul dan pesan notifikasi terlebih dahulu.');
      return;
    }
    setSendingNotif(true);
    try {
      await sendNotification({
        title: notifTitle.trim(),
        body: notifBody.trim(),
        targetScreen: notifTarget,
        audience: notifAudience,
      });
      setNotifTitle('');
      setNotifBody('');
      await triggerSuccessHaptic();
      Alert.alert('Notifikasi terkirim', 'Notifikasi akan muncul di inbox pengguna dan dikirim sebagai push ke perangkat yang terdaftar.');
    } catch (requestError: unknown) {
      await triggerWarningHaptic();
      Alert.alert(
        'Notifikasi gagal dikirim',
        requestError instanceof Error ? requestError.message : 'Silakan coba lagi.',
      );
    } finally {
      setSendingNotif(false);
    }
  };

  if (!isAdmin) {
    return <Redirect href="/" />;
  }

  const accountName = String(user?.user_metadata?.callsign ?? user?.email?.split('@')[0] ?? 'Admin');

  const summaryCards: Array<{ label: string; value: string; color: string; background: string }> = [
    { label: 'Total Pesanan', value: String(summary.totalOrders), color: COLORS.text, background: COLORS.cream },
    { label: 'Total Omzet', value: formatRupiah(summary.totalRevenue), color: COLORS.greenDark, background: COLORS.greenLight },
    { label: 'Menunggu', value: String(summary.byStatus.Menunggu), color: STATUS_COLORS.Menunggu.color, background: STATUS_COLORS.Menunggu.background },
    { label: 'Diproses', value: String(summary.byStatus.Diproses), color: STATUS_COLORS.Diproses.color, background: STATUS_COLORS.Diproses.background },
    { label: 'Selesai', value: String(summary.byStatus.Selesai), color: STATUS_COLORS.Selesai.color, background: STATUS_COLORS.Selesai.background },
    { label: 'Dibatalkan', value: String(summary.byStatus.Dibatalkan), color: STATUS_COLORS.Dibatalkan.color, background: STATUS_COLORS.Dibatalkan.background },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refreshAll()} tintColor={COLORS.green} />
      }
    >
      <View style={styles.row}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.pageTitle}>Dashboard Admin</Text>
          <Text style={h.subtitle}>Halo, {accountName} 👋 — kelola pesanan dan komunikasi pelanggan.</Text>
        </View>
        <View style={h.adminChip}>
          <Text style={h.adminChipText}>Admin</Text>
        </View>
      </View>

      {/* Ringkasan */}
      <View style={h.panel}>
        <Text style={h.panelTitle}>📊 Ringkasan Toko</Text>
        <View style={h.statsGrid}>
          {summaryCards.map(card => (
            <View key={card.label} style={[h.statCard, { backgroundColor: card.background }]}>
              <Text style={h.statLabel}>{card.label}</Text>
              <Text style={[h.statValue, { color: card.color }]}>{card.value}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Kirim Notifikasi */}
      <View style={h.panel}>
        <Text style={h.panelTitle}>📣 Kirim Notifikasi</Text>
        <Text style={[styles.muted, { marginTop: 4, fontSize: 12 }]}>
          Kirim promo atau informasi penting langsung ke inbox pengguna AgrobioStore.
        </Text>

        <Text style={h.fieldLabel}>Judul</Text>
        <TextInput
          value={notifTitle}
          onChangeText={setNotifTitle}
          placeholder="Contoh: Promo Benih Unggul"
          placeholderTextColor="#87938A"
          style={h.input}
          maxLength={120}
          editable={!sendingNotif}
        />
        <Text style={h.fieldLabel}>Pesan</Text>
        <TextInput
          value={notifBody}
          onChangeText={setNotifBody}
          placeholder="Tulis pesan notifikasi untuk pengguna..."
          placeholderTextColor="#87938A"
          style={[h.input, { minHeight: 78 }]}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          maxLength={1000}
          editable={!sendingNotif}
        />

        <Text style={h.fieldLabel}>Kirim Kepada</Text>
        <View style={h.optionRow}>
          {AUDIENCE_OPTIONS.map(option => {
            const active = notifAudience === option.value;
            return (
              <Pressable
                key={option.value}
                disabled={sendingNotif}
                onPress={() => setNotifAudience(option.value)}
                style={[h.optionPill, active && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={h.fieldLabel}>Buka Layar Saat Diketuk</Text>
        <View style={h.optionRow}>
          {TARGET_OPTIONS.map(option => {
            const active = notifTarget === option.value;
            return (
              <Pressable
                key={option.value}
                disabled={sendingNotif}
                onPress={() => setNotifTarget(option.value)}
                style={[h.optionPill, active && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          disabled={sendingNotif}
          onPress={() => void handleSendNotification()}
          style={[styles.primaryButton, { opacity: sendingNotif ? 0.65 : 1 }]}
        >
          {sendingNotif ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryButtonText}>Kirim Notifikasi</Text>
          )}
        </Pressable>
        <Text style={h.hint}>
          Notifikasi juga dapat dibuat langsung dari tabel <Text style={h.hintMono}>public.notifications</Text> di Supabase.
        </Text>
      </View>

      {/* Pesanan */}
      <View style={h.panel}>
        <View style={styles.row}>
          <Text style={h.panelTitle}>🗂️ Pesanan Masuk ({filteredOrders.length})</Text>
          <Pressable onPress={() => void refreshAll()}>
            <Text style={h.linkText}>Muat ulang</Text>
          </Pressable>
        </View>

        <View style={[h.optionRow, { marginTop: 10 }]}>
          {ORDER_FILTERS.map(filter => {
            const active = orderFilter === filter;
            return (
              <Pressable
                key={filter}
                onPress={() => setOrderFilter(filter)}
                style={[h.optionPill, active && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{filter}</Text>
              </Pressable>
            );
          })}
        </View>

        {loading && orders.length === 0 ? (
          <View style={h.centerBox}>
            <ActivityIndicator color={COLORS.green} />
            <Text style={[styles.muted, { marginTop: 8 }]}>Memuat pesanan...</Text>
          </View>
        ) : error ? (
          <View style={h.errorBox}>
            <Text style={h.errorTitle}>Pesanan gagal dimuat</Text>
            <Text style={h.errorText}>{error}</Text>
            <Pressable onPress={() => void loadOrders()} style={{ marginTop: 9 }}>
              <Text style={h.linkText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : filteredOrders.length === 0 ? (
          <View style={h.centerBox}>
            <Text style={{ fontSize: 28, marginBottom: 6 }}>🗂️</Text>
            <Text style={h.emptyTitle}>
              {orders.length === 0 ? 'Belum ada pesanan masuk' : 'Tidak ada pesanan dengan status ini'}
            </Text>
            <Text style={h.emptyText}>
              {orders.length === 0
                ? 'Pesanan pelanggan akan muncul otomatis di sini.'
                : 'Coba pilih filter status lain.'}
            </Text>
          </View>
        ) : (
          filteredOrders.map(order => {
            const nextStatus = nextStatusFor(order.status);
            const canCancel = order.status === 'Menunggu' || order.status === 'Diproses';
            const isBusy = busyOrderId === order.id;
            const statusStyle = STATUS_COLORS[order.status];
            return (
              <View key={order.id} style={h.orderCard}>
                <View style={styles.row}>
                  <Text style={h.orderId}>Pesanan #{order.id.slice(0, 8).toUpperCase()}</Text>
                  <View style={[h.statusPill, { backgroundColor: statusStyle.background }]}>
                    <Text style={[h.statusText, { color: statusStyle.color }]}>{order.status}</Text>
                  </View>
                </View>
                <Text style={h.buyerName}>{order.buyer_name}</Text>
                <Text style={h.orderItems}>{itemSummary(order)}</Text>
                <Text style={h.orderAddress}>{order.delivery_address}</Text>
                <View style={[styles.row, { marginTop: 8 }]}>
                  <Text style={h.orderMeta}>{itemQuantity(order)} barang · {order.payment_method}</Text>
                  <Text style={h.orderTotal}>{formatRupiah(Number(order.total_amount))}</Text>
                </View>
                <Text style={h.orderDate}>{new Date(order.created_at).toLocaleString('id-ID')}</Text>

                {nextStatus || canCancel ? (
                  <View style={h.orderActions}>
                    {nextStatus ? (
                      <Pressable
                        disabled={isBusy}
                        onPress={() => void changeStatus(order, nextStatus)}
                        style={[h.actionButton, { backgroundColor: COLORS.green, opacity: isBusy ? 0.6 : 1 }]}
                      >
                        <Text style={h.actionButtonText}>
                          {isBusy ? 'Memproses...' : nextStatusLabel(order.status)}
                        </Text>
                      </Pressable>
                    ) : null}
                    {canCancel ? (
                      <Pressable
                        disabled={isBusy}
                        onPress={() => void changeStatus(order, 'Dibatalkan')}
                        style={[h.actionButton, { backgroundColor: COLORS.redLight, opacity: isBusy ? 0.6 : 1 }]}
                      >
                        <Text style={[h.actionButtonText, { color: COLORS.red }]}>Batalkan</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>

      <Pressable
        onPress={() => {
          void triggerLightHaptic();
          router.replace('/');
        }}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>← Kembali ke Beranda</Text>
      </Pressable>
      <Text style={styles.footerNote}>© 2026 AgrobioStore · Dashboard Admin</Text>
    </ScrollView>
  );
}

const h = StyleSheet.create({
  subtitle: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 3 },
  adminChip: { backgroundColor: COLORS.goldLight, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  adminChipText: { color: '#80551F', fontSize: 11, fontWeight: '800' },
  panel: {
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 16,
  },
  panelTitle: { color: COLORS.text, fontSize: 16.5, fontWeight: '800' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12 },
  statCard: { width: '48.5%', borderRadius: 13, padding: 12, marginBottom: 9 },
  statLabel: { color: COLORS.muted, fontSize: 10.5, fontWeight: '600' },
  statValue: { fontSize: 18, fontWeight: '800', marginTop: 4 },
  fieldLabel: { color: COLORS.text, fontSize: 12.5, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 13.5,
    color: COLORS.text,
  },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionPill: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  hint: { color: COLORS.muted, fontSize: 10.5, lineHeight: 16, marginTop: 9 },
  hintMono: { fontFamily: 'monospace', color: COLORS.greenDark },
  linkText: { color: COLORS.green, fontWeight: '800', fontSize: 12 },
  centerBox: { paddingVertical: 22, alignItems: 'center' },
  emptyTitle: { color: COLORS.text, fontWeight: '800', fontSize: 13.5 },
  emptyText: { color: COLORS.muted, fontSize: 11.5, marginTop: 3, textAlign: 'center' },
  errorBox: { backgroundColor: COLORS.redLight, borderRadius: 11, padding: 12, marginTop: 12 },
  errorTitle: { color: COLORS.red, fontWeight: '700', fontSize: 12 },
  errorText: { color: COLORS.red, fontSize: 12, marginTop: 4 },
  orderCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
    marginTop: 12,
    backgroundColor: COLORS.surface,
  },
  orderId: { color: COLORS.text, fontWeight: '800', fontSize: 13.5, flex: 1 },
  statusPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  statusText: { fontSize: 10, fontWeight: '800' },
  buyerName: { color: COLORS.text, fontWeight: '700', fontSize: 12.5, marginTop: 8 },
  orderItems: { color: COLORS.text, fontSize: 12, marginTop: 4, lineHeight: 18 },
  orderAddress: { color: COLORS.muted, fontSize: 11.5, marginTop: 3, lineHeight: 17 },
  orderMeta: { color: COLORS.muted, fontSize: 11 },
  orderTotal: { color: COLORS.greenDark, fontWeight: '900', fontSize: 16 },
  orderDate: { color: COLORS.muted, fontSize: 10.5, marginTop: 4 },
  orderActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  actionButton: { borderRadius: 9, paddingVertical: 9, paddingHorizontal: 12 },
  actionButtonText: { color: COLORS.white, fontWeight: '800', fontSize: 11 },
});
