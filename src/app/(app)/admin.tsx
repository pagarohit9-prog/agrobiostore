import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { COLORS, styles } from '@/constants/styles';
import { formatRupiah } from '@/constants/products';
import { useAuth } from '@/context/AuthContext';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/types/auth';
import {
  getAllOrdersForAdmin,
  summarizeOrders,
  updateOrderStatusAsAdmin,
} from '@/services/orderService';
import type { OrderRecord, OrderStatus } from '@/types/order';
import {
  triggerLightHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/services/deviceFeedbackService';

const STATUS_COLORS: Record<OrderStatus, string> = {
  Menunggu: COLORS.orange,
  Diproses: '#2563EB',
  Selesai: COLORS.green,
  Dibatalkan: COLORS.red,
};

// Fungsi kustom: menentukan transisi status pesanan berikutnya.
function nextStatusFor(status: OrderStatus): OrderStatus | null {
  if (status === 'Menunggu') return 'Diproses';
  if (status === 'Diproses') return 'Selesai';
  return null;
}

function nextStatusLabel(status: OrderStatus): string {
  if (status === 'Menunggu') return '▶ Proses Pesanan';
  if (status === 'Diproses') return '✓ Selesaikan Pesanan';
  return '';
}

export default function AdminScreen() {
  const { user, role, isAdmin, isPreviewMode } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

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
      setError(requestError instanceof Error ? requestError.message : 'Data pesanan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const summary = useMemo(() => summarizeOrders(orders), [orders]);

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
    // Optimistic UI: status langsung berubah sebelum server/local storage merespons.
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

  // Pertahanan berlapis: selain Stack.Protected di _layout, layar ini juga menolak non-admin.
  if (!isAdmin) {
    return <Redirect href="/" />;
  }

  const summaryCards: Array<{ label: string; value: string; color: string }> = [
    { label: 'Total Pesanan', value: String(summary.totalOrders), color: COLORS.text },
    { label: 'Total Omzet (non-batal)', value: formatRupiah(summary.totalRevenue), color: COLORS.greenDark },
    { label: 'Menunggu', value: String(summary.byStatus.Menunggu), color: STATUS_COLORS.Menunggu },
    { label: 'Diproses', value: String(summary.byStatus.Diproses), color: STATUS_COLORS.Diproses },
    { label: 'Selesai', value: String(summary.byStatus.Selesai), color: STATUS_COLORS.Selesai },
    { label: 'Dibatalkan', value: String(summary.byStatus.Dibatalkan), color: STATUS_COLORS.Dibatalkan },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refreshAll()} tintColor={COLORS.green} />
      }
    >
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Panel Admin</Text>
        <View style={[styles.badgePill, { backgroundColor: COLORS.goldLight }]}>
          <Text style={[styles.badgePillText, { color: '#80551F' }]}>RBAC · ADMIN</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Kelola seluruh pesanan pelanggan AgrobioStore. Halaman ini hanya dapat diakses oleh akun dengan peran Admin.
      </Text>

      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>🛡️ Kontrol Akses Berbasis Peran</Text>
          <Text style={{ color: COLORS.green, fontSize: 10, fontWeight: '800' }}>{role.toUpperCase()}</Text>
        </View>
        <View style={styles.monoBox}>
          <Text style={styles.monoText}>Akun        : {user?.email ?? '-'}</Text>
          <Text style={styles.monoText}>Peran       : {ROLE_LABELS[role]}</Text>
          <Text style={styles.monoText}>Izin        : {ROLE_DESCRIPTIONS[role]}</Text>
          <Text style={styles.monoText}>Sumber Data : {isPreviewMode ? 'AsyncStorage lokal perangkat' : 'Cloud Supabase (RLS admin)'}</Text>
        </View>
        <Text style={[styles.muted, { fontSize: 11, marginTop: 8 }]}>
          User biasa tidak melihat tombol Panel Admin dan tidak dapat membuka rute /admin. Di Supabase, policy RLS
          memeriksa klaim app_metadata.role = &apos;admin&apos; pada JWT sehingga pembatasan juga berlaku di server.
        </Text>
      </View>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>📊 Ringkasan Pesanan</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 10 }}>
          {summaryCards.map(card => (
            <View
              key={card.label}
              style={{ width: '48%', backgroundColor: COLORS.cream, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 12, marginBottom: 10 }}
            >
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>{card.label}</Text>
              <Text style={{ color: card.color, fontSize: 17, fontWeight: '800', marginTop: 4 }}>{card.value}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800', flex: 1 }}>
            🗂️ Semua Pesanan Pelanggan ({orders.length})
          </Text>
          <Pressable onPress={() => void refreshAll()}>
            <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 12 }}>Refresh</Text>
          </Pressable>
        </View>

        {loading && orders.length === 0 ? (
          <View style={{ paddingVertical: 22, alignItems: 'center' }}>
            <ActivityIndicator color={COLORS.green} />
            <Text style={[styles.muted, { marginTop: 8 }]}>Mengambil seluruh pesanan...</Text>
          </View>
        ) : error ? (
          <View style={{ backgroundColor: COLORS.redLight, borderRadius: 11, padding: 12, marginTop: 12 }}>
            <Text style={{ color: COLORS.red, fontWeight: '700', fontSize: 12 }}>Gagal memuat pesanan</Text>
            <Text style={{ color: COLORS.red, fontSize: 12, marginTop: 4 }}>{error}</Text>
            <Pressable onPress={() => void loadOrders()} style={{ marginTop: 9 }}>
              <Text style={{ color: COLORS.greenDark, fontWeight: '800', fontSize: 12 }}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : orders.length === 0 ? (
          <View style={{ paddingVertical: 18 }}>
            <Text style={{ color: COLORS.text, fontWeight: '700' }}>Belum ada pesanan masuk.</Text>
            <Text style={[styles.muted, { marginTop: 4 }]}>
              Minta akun Petani membuat pesanan dari keranjang, lalu kembali ke panel ini untuk memprosesnya.
            </Text>
          </View>
        ) : (
          orders.map(order => {
            const nextStatus = nextStatusFor(order.status);
            const canCancel = order.status === 'Menunggu' || order.status === 'Diproses';
            const isBusy = busyOrderId === order.id;
            return (
              <View
                key={order.id}
                style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 13, marginTop: 12, backgroundColor: COLORS.surface }}
              >
                <View style={styles.row}>
                  <Text style={{ color: COLORS.text, fontWeight: '800', flex: 1 }}>
                    Pesanan #{order.id.slice(0, 8).toUpperCase()}
                  </Text>
                  <View style={[styles.badgePill, { backgroundColor: COLORS.white, borderWidth: 1, borderColor: STATUS_COLORS[order.status] }]}>
                    <Text style={{ color: STATUS_COLORS[order.status], fontSize: 10, fontWeight: '800' }}>
                      {order.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={{ color: COLORS.text, fontWeight: '700', marginTop: 8 }}>{order.buyer_name}</Text>
                <Text style={[styles.muted, { fontSize: 11, marginTop: 2 }]}>
                  Akun: {order.user_id.slice(0, 14)}… · {order.payment_method}
                </Text>
                <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]}>{order.delivery_address}</Text>
                <View style={[styles.row, { marginTop: 8 }]}>
                  <Text style={[styles.muted, { fontSize: 11 }]}>
                    {Array.isArray(order.items) ? order.items.reduce((sum, item) => sum + item.quantity, 0) : 0} barang
                  </Text>
                  <Text style={{ color: COLORS.greenDark, fontWeight: '900', fontSize: 16 }}>
                    {formatRupiah(Number(order.total_amount))}
                  </Text>
                </View>
                <Text style={[styles.muted, { fontSize: 11, marginTop: 3 }]}>
                  {new Date(order.created_at).toLocaleString('id-ID')}
                </Text>

                {nextStatus || canCancel ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    {nextStatus ? (
                      <Pressable
                        disabled={isBusy}
                        onPress={() => void changeStatus(order, nextStatus)}
                        style={{ backgroundColor: COLORS.green, borderRadius: 9, paddingVertical: 9, paddingHorizontal: 11, opacity: isBusy ? 0.6 : 1 }}
                      >
                        <Text style={{ color: COLORS.white, fontWeight: '800', fontSize: 11 }}>
                          {isBusy ? 'Memproses...' : nextStatusLabel(order.status)}
                        </Text>
                      </Pressable>
                    ) : null}
                    {canCancel ? (
                      <Pressable
                        disabled={isBusy}
                        onPress={() => void changeStatus(order, 'Dibatalkan')}
                        style={{ backgroundColor: COLORS.redLight, borderRadius: 9, paddingVertical: 9, paddingHorizontal: 11, opacity: isBusy ? 0.6 : 1 }}
                      >
                        <Text style={{ color: COLORS.red, fontWeight: '800', fontSize: 11 }}>Batalkan</Text>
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
      <Text style={styles.footerNote}>
        Panel Admin · Role-Based Access Control AgrobioStore. Perubahan status disimpan permanen dan tetap ada setelah aplikasi ditutup.
      </Text>
    </ScrollView>
  );
}
