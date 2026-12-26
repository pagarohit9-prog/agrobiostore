import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { PRODUCTS, formatRupiah } from '@/constants/products';
import { COLORS, styles } from '@/constants/styles';
import { ProductCategory } from '@/types/product';
import type { OrderRecord, OrderStatus } from '@/types/order';
import type { MissionRecord, MissionStatus } from '@/types/mission';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useNotificationCenter } from '@/context/NotificationContext';
import { getMyOrders, updateMyOrderStatus } from '@/services/orderService';
import { getMyMissions, createMission, updateMyMissionStatus, deleteMyMission } from '@/services/missionService';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';
import {
  cancelSpecificScheduledNotification,
  ensureNotificationChannelAndPermission,
  scheduleDelayedAgroNotification,
} from '@/services/notificationService';

const CATEGORIES: Array<'Semua' | ProductCategory> = ['Semua', 'Benih', 'Pupuk', 'Alat', 'Biosistem'];

const STATUS_COLORS: Record<OrderStatus, { color: string; background: string }> = {
  Menunggu: { color: '#A56212', background: '#FFF3E4' },
  Diproses: { color: '#1D4ED8', background: '#EEF4FF' },
  Selesai: { color: COLORS.greenDark, background: COLORS.greenLight },
  Dibatalkan: { color: COLORS.red, background: COLORS.redLight },
};

function orderItemSummary(order: OrderRecord): string {
  if (!Array.isArray(order.items) || order.items.length === 0) return 'Tanpa rincian barang';
  return order.items.map(item => `${item.name} ×${item.quantity}`).join(', ');
}

function orderQuantity(order: OrderRecord): number {
  if (!Array.isArray(order.items)) return 0;
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

export default function HomeScreen() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Semua' | ProductCategory>('Semua');
  const [visibleProducts, setVisibleProducts] = useState(PRODUCTS);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [missionTitle, setMissionTitle] = useState('');
  const [missionsLoading, setMissionsLoading] = useState(true);
  const [missionsError, setMissionsError] = useState('');
  const [missionActionId, setMissionActionId] = useState<string | null>(null);
  const [missionNotifMap, setMissionNotifMap] = useState<Record<string, string>>({});
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const { totalItems, addItem } = useCart();
  const { user, signOut, isAdmin } = useAuth();
  const { unreadCount } = useNotificationCenter();

  useEffect(() => {
    const keyword = search.trim().toLowerCase();
    const filtered = PRODUCTS.filter(product => {
      const matchesSearch =
        product.name.toLowerCase().includes(keyword) ||
        product.category.toLowerCase().includes(keyword);
      const matchesCategory = category === 'Semua' || product.category === category;
      return matchesSearch && matchesCategory;
    });
    setVisibleProducts(filtered);
  }, [search, category]);

  const productStockTotal = useMemo(
    () => visibleProducts.reduce((sum, product) => sum + product.stock, 0),
    [visibleProducts],
  );

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    setOrdersError('');
    try {
      setOrders(await getMyOrders(user.id));
    } catch (requestError: unknown) {
      setOrdersError(
        requestError instanceof Error ? requestError.message : 'Pesanan gagal dimuat. Coba lagi.',
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [user]);

  const loadMissions = useCallback(async () => {
    if (!user) {
      setMissions([]);
      setMissionsLoading(false);
      return;
    }
    setMissionsLoading(true);
    setMissionsError('');
    try {
      setMissions(await getMyMissions(user.id));
    } catch (requestError: unknown) {
      setMissionsError(
        requestError instanceof Error ? requestError.message : 'Agenda gagal dimuat. Coba lagi.',
      );
    } finally {
      setMissionsLoading(false);
    }
  }, [user]);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadOrders(), loadMissions()]);
    setRefreshing(false);
  }, [loadOrders, loadMissions]);

  useEffect(() => {
    void loadOrders();
    void loadMissions();
  }, [loadOrders, loadMissions]);

  const openProduct = (id: string) => router.push({ pathname: '/products/[id]', params: { id } });

  const addQuickly = (id: string) => {
    const product = PRODUCTS.find(item => item.id === id);
    if (!product) return;
    addItem(product);
    void triggerSuccessHaptic();
    Alert.alert('Ditambahkan ke keranjang', `${product.name} siap dipesan.`);
  };

  const handleAddMission = async () => {
    if (!user || missionActionId) return;
    if (!missionTitle.trim()) {
      Alert.alert('Judul belum diisi', 'Tuliskan kegiatan perawatan lahan terlebih dahulu.');
      return;
    }

    const cleanTitle = missionTitle.trim();
    const temporaryId = `temp-${Date.now()}`;
    const temporaryMission: MissionRecord = {
      id: temporaryId,
      title: cleanTitle,
      reward_points: 100,
      user_id: user.id,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    setMissions(current => [temporaryMission, ...current]);
    setMissionTitle('');
    setMissionActionId(temporaryId);
    try {
      const saved = await createMission(user.id, cleanTitle, 100);
      setMissions(current => current.map(item => (item.id === temporaryId ? saved : item)));
      const perm = await ensureNotificationChannelAndPermission();
      if (perm.granted) {
        const scheduledId = await scheduleDelayedAgroNotification(
          'Pengingat Agenda Lahan 🌿',
          `Jangan lupa selesaikan: ${cleanTitle}`,
          1800,
          { screen: '/', missionId: saved.id },
        );
        setMissionNotifMap(prev => ({ ...prev, [saved.id]: scheduledId }));
      }
      await triggerSuccessHaptic();
    } catch (requestError: unknown) {
      setMissions(current => current.filter(item => item.id !== temporaryId));
      setMissionTitle(cleanTitle);
      Alert.alert(
        'Agenda gagal disimpan',
        requestError instanceof Error ? requestError.message : 'Silakan coba lagi.',
      );
    } finally {
      setMissionActionId(null);
    }
  };

  const handleToggleMission = async (mission: MissionRecord) => {
    if (!user || missionActionId) return;
    const previousMissions = missions;
    const nextStatus: MissionStatus = mission.status === 'completed' ? 'pending' : 'completed';
    setMissionActionId(mission.id);
    setMissions(current =>
      current.map(item => (item.id === mission.id ? { ...item, status: nextStatus } : item)),
    );

    try {
      const updated = await updateMyMissionStatus(mission.id, user.id, nextStatus);
      setMissions(current => current.map(item => (item.id === mission.id ? updated : item)));
      if (nextStatus === 'completed' && missionNotifMap[mission.id]) {
        await cancelSpecificScheduledNotification(missionNotifMap[mission.id]);
        setMissionNotifMap(prev => {
          const copy = { ...prev };
          delete copy[mission.id];
          return copy;
        });
      }
      await triggerLightHaptic();
    } catch (requestError: unknown) {
      setMissions(previousMissions);
      Alert.alert(
        'Agenda gagal diperbarui',
        requestError instanceof Error ? requestError.message : 'Silakan coba lagi.',
      );
    } finally {
      setMissionActionId(null);
    }
  };

  const handleDeleteMission = (mission: MissionRecord) => {
    if (!user || missionActionId) return;

    const performDelete = async () => {
      const previousMissions = missions;
      setMissionActionId(mission.id);
      setMissions(current => current.filter(item => item.id !== mission.id));

      try {
        await deleteMyMission(mission.id, user.id);
      } catch (error: unknown) {
        setMissions(previousMissions);
        const message = error instanceof Error ? error.message : 'Silakan coba lagi.';
        if (Platform.OS === 'web') {
          window.alert(message);
        } else {
          Alert.alert('Agenda gagal dihapus', message);
        }
      } finally {
        setMissionActionId(null);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Hapus agenda perawatan ini?')) {
        void performDelete();
      }
    } else {
      Alert.alert('Hapus agenda?', 'Agenda ini akan dihapus dari akunmu.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => void performDelete() },
      ]);
    }
  };

  const handleSignOut = () => {
    const performSignOut = async () => {
      try {
        await signOut();
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Keluar gagal.';
        if (Platform.OS === 'web') {
          window.alert(message);
        } else {
          Alert.alert('Gagal keluar', message);
        }
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Yakin ingin keluar dari AgrobioStore?')) {
        void performSignOut();
      }
    } else {
      Alert.alert('Keluar dari AgrobioStore?', 'Sesi login akan diakhiri.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: () => void performSignOut() },
      ]);
    }
  };

  const handleCancelOrder = async (order: OrderRecord) => {
    if (!user || busyOrderId) return;
    const previousOrders = orders;
    setBusyOrderId(order.id);
    setOrders(current =>
      current.map(item => (item.id === order.id ? { ...item, status: 'Dibatalkan' } : item)),
    );

    try {
      const updated = await updateMyOrderStatus(order.id, user.id, 'Dibatalkan');
      setOrders(current => current.map(item => (item.id === order.id ? updated : item)));
    } catch (requestError: unknown) {
      setOrders(previousOrders);
      Alert.alert(
        'Pesanan gagal dibatalkan',
        requestError instanceof Error ? requestError.message : 'Silakan coba lagi.',
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const accountName = String(user?.user_metadata?.callsign ?? user?.email?.split('@')[0] ?? 'Petani');
  const visibleOrders = showAllOrders ? orders : orders.slice(0, 2);

  const quickActions = [
    { icon: '🌦️', label: 'Cuaca', desc: 'Prakiraan lahan', route: '/weather' },
    { icon: '📍', label: 'Lokasi Lahan', desc: 'Titik GPS', route: '/device-location' },
    { icon: '📷', label: 'Kamera', desc: 'Foto tanaman', route: '/device-camera' },
    { icon: '🧰', label: 'Lahan', desc: 'Semua fitur', route: '/device-hub' },
  ] as const;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refreshAll()} tintColor={COLORS.green} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.brand}>🌿 AgrobioStore</Text>
          <Text style={styles.tagline}>Kebutuhan pertanian dalam satu genggaman</Text>
        </View>
        <View style={h.headerActions}>
          <Pressable style={h.iconButton} onPress={() => router.push('/notifications')} accessibilityLabel="Notifikasi">
            <Text style={h.iconButtonText}>🔔</Text>
            {unreadCount > 0 ? (
              <View style={h.unreadBadge}>
                <Text style={h.unreadBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable style={styles.cartButton} onPress={() => router.push('/cart')}>
            <Text style={styles.cartButtonText}>🛒 {totalItems}</Text>
          </Pressable>
        </View>
      </View>

      {/* Sapaan akun */}
      <View style={h.greetingRow}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={h.greeting}>Halo, {accountName} 👋</Text>
          <Text style={h.greetingSub}>Cari kebutuhan lahan apa hari ini?</Text>
        </View>
        <View style={[h.roleChip, isAdmin ? h.roleChipAdmin : null]}>
          <Text style={[h.roleChipText, isAdmin ? h.roleChipTextAdmin : null]}>
            {isAdmin ? 'Admin' : 'Petani'}
          </Text>
        </View>
        <Pressable onPress={handleSignOut} style={h.logoutButton}>
          <Text style={h.logoutText}>Keluar</Text>
        </Pressable>
      </View>

      {/* Dashboard Admin */}
      {isAdmin ? (
        <Pressable onPress={() => router.push('/admin')} style={h.adminBanner}>
          <View style={{ flex: 1 }}>
            <Text style={h.adminEyebrow}>DASHBOARD ADMIN</Text>
            <Text style={h.adminTitle}>Kelola pesanan &amp; kirim notifikasi</Text>
            <Text style={h.adminText}>Pantau omzet, proses pesanan pelanggan, dan kirim info promo ke pengguna.</Text>
          </View>
          <Text style={h.adminArrow}>›</Text>
        </Pressable>
      ) : null}

      {/* Hero */}
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>SOLUSI DIGITAL PERTANIAN BIOSISTEM</Text>
        <Text style={styles.heroTitle}>Tumbuh lebih baik, mulai dari kebutuhan yang tepat.</Text>
        <Text style={styles.heroText}>
          Benih, pupuk, alat, cuaca, dan perawatan lahan — semua ada di genggamanmu.
        </Text>
        <Pressable
          onPress={() => {
            setCategory('Semua');
            setSearch('');
          }}
          style={h.heroButton}
        >
          <Text style={h.heroButtonText}>Belanja Sekarang</Text>
        </Pressable>
      </View>

      {/* Aksi cepat */}
      <View style={h.quickRow}>
        {quickActions.map(action => (
          <Pressable
            key={labelKey(action.label)}
            onPress={() => {
              void triggerLightHaptic();
              router.push(action.route);
            }}
            style={h.quickTile}
          >
            <View style={h.quickIconBox}>
              <Text style={h.quickIcon}>{action.icon}</Text>
            </View>
            <Text style={h.quickLabel}>{action.label}</Text>
            <Text style={h.quickDesc}>{action.desc}</Text>
          </Pressable>
        ))}
      </View>

      {/* Katalog */}
      <View style={h.sectionHeader}>
        <Text style={styles.sectionTitle}>Katalog Produk</Text>
        <Text style={h.sectionMeta}>{visibleProducts.length} produk</Text>
      </View>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Cari benih, pupuk, alat..."
        placeholderTextColor="#87938A"
        style={[styles.search, { marginBottom: 10 }]}
      />
      <View style={styles.categoryRow}>
        {CATEGORIES.map(item => (
          <Pressable
            key={item}
            onPress={() => setCategory(item)}
            style={[styles.categoryPill, category === item && styles.categoryPillActive]}
          >
            <Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={h.catalogNote}>{productStockTotal} unit siap dikirim untuk kategori pilihanmu.</Text>

      {visibleProducts.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🔎</Text>
          <Text style={{ color: COLORS.text, fontWeight: '700' }}>Produk tidak ditemukan</Text>
          <Text style={styles.muted}>Coba kata kunci atau kategori lain.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {visibleProducts.map(product => (
            <View key={product.id} style={styles.productCard}>
              <Pressable onPress={() => openProduct(product.id)}>
                <View style={styles.productIcon}>
                  <Text style={styles.productEmoji}>{product.icon}</Text>
                </View>
                <Text style={styles.categoryLabel}>{product.category}</Text>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productUnit}>{product.unit} · Stok {product.stock}</Text>
                <Text style={styles.productPrice}>{formatRupiah(product.price)}</Text>
              </Pressable>
              <Pressable onPress={() => addQuickly(product.id)} style={styles.smallButton}>
                <Text style={styles.smallButtonText}>+ Keranjang</Text>
              </Pressable>
              <Pressable
                onPress={() => openProduct(product.id)}
                style={{ paddingVertical: 8, alignItems: 'center' }}
              >
                <Text style={{ color: COLORS.green, fontSize: 11, fontWeight: '700' }}>Lihat detail</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {/* Pesanan Saya */}
      <View style={h.panel}>
        <View style={styles.row}>
          <View>
            <Text style={h.panelTitle}>📦 Pesanan Saya</Text>
            <Text style={h.panelSub}>Pantau status pesananmu di sini.</Text>
          </View>
          <Pressable onPress={() => void loadOrders()}>
            <Text style={h.linkText}>Muat ulang</Text>
          </Pressable>
        </View>

        {ordersLoading && orders.length === 0 ? (
          <View style={h.centerBox}>
            <ActivityIndicator color={COLORS.green} />
            <Text style={[styles.muted, { marginTop: 8 }]}>Memuat pesanan...</Text>
          </View>
        ) : ordersError ? (
          <View style={h.errorBox}>
            <Text style={h.errorTitle}>Pesanan belum bisa dimuat</Text>
            <Text style={h.errorText}>{ordersError}</Text>
            <Pressable onPress={() => void loadOrders()} style={{ marginTop: 9 }}>
              <Text style={h.linkText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : orders.length === 0 ? (
          <View style={h.emptyBox}>
            <Text style={{ fontSize: 30, marginBottom: 6 }}>🛒</Text>
            <Text style={h.emptyTitle}>Belum ada pesanan</Text>
            <Text style={h.emptyText}>Yuk mulai belanja kebutuhan lahanmu dari katalog di atas.</Text>
          </View>
        ) : (
          <>
            {visibleOrders.map(order => {
              const statusStyle = STATUS_COLORS[order.status];
              const canCancel = order.status === 'Menunggu' || order.status === 'Diproses';
              const isBusy = busyOrderId === order.id;
              return (
                <View key={order.id} style={h.orderCard}>
                  <View style={styles.row}>
                    <Text style={h.orderId}>Pesanan #{order.id.slice(0, 8).toUpperCase()}</Text>
                    <View style={[h.statusPill, { backgroundColor: statusStyle.background }]}>
                      <Text style={[h.statusText, { color: statusStyle.color }]}>{order.status}</Text>
                    </View>
                  </View>
                  <Text style={h.orderItems} numberOfLines={2}>{orderItemSummary(order)}</Text>
                  <Text style={h.orderAddress} numberOfLines={2}>{order.delivery_address}</Text>
                  <View style={[styles.row, { marginTop: 8 }]}>
                    <Text style={h.orderMeta}>{orderQuantity(order)} barang · {order.payment_method}</Text>
                    <Text style={h.orderTotal}>{formatRupiah(Number(order.total_amount))}</Text>
                  </View>
                  <Text style={h.orderDate}>{new Date(order.created_at).toLocaleString('id-ID')}</Text>
                  {canCancel ? (
                    <Pressable
                      disabled={isBusy}
                      onPress={() => void handleCancelOrder(order)}
                      style={[h.cancelButton, { opacity: isBusy ? 0.6 : 1 }]}
                    >
                      <Text style={h.cancelButtonText}>{isBusy ? 'Memproses...' : 'Batalkan Pesanan'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
            {orders.length > 2 ? (
              <Pressable onPress={() => setShowAllOrders(value => !value)} style={h.moreButton}>
                <Text style={h.linkText}>
                  {showAllOrders ? 'Tampilkan lebih sedikit' : `Lihat semua pesanan (${orders.length})`}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      {/* Agenda Perawatan Lahan */}
      <View style={h.panel}>
        <View style={styles.row}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={h.panelTitle}>🌱 Agenda Perawatan Lahan</Text>
            <Text style={h.panelSub}>Catat kegiatan perawatan agar tidak terlewat.</Text>
          </View>
        </View>
        <TextInput
          value={missionTitle}
          onChangeText={setMissionTitle}
          placeholder="Contoh: Pemupukan minggu ini"
          placeholderTextColor="#87938A"
          style={[styles.search, { marginTop: 10, marginBottom: 0 }]}
          editable={!missionActionId}
          maxLength={100}
        />
        <Pressable
          onPress={() => void handleAddMission()}
          disabled={Boolean(missionActionId)}
          style={[styles.primaryButton, { marginTop: 9, opacity: missionActionId ? 0.6 : 1 }]}
        >
          <Text style={styles.primaryButtonText}>+ Tambah Agenda</Text>
        </Pressable>

        {missionsLoading && missions.length === 0 ? (
          <View style={h.centerBox}>
            <ActivityIndicator color={COLORS.green} />
            <Text style={[styles.muted, { marginTop: 8 }]}>Memuat agenda...</Text>
          </View>
        ) : missionsError ? (
          <View style={h.errorBox}>
            <Text style={h.errorText}>{missionsError}</Text>
            <Pressable onPress={() => void loadMissions()} style={{ marginTop: 8 }}>
              <Text style={h.linkText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : missions.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>
            Belum ada agenda. Tambahkan kegiatan perawatan lahan pertamamu.
          </Text>
        ) : (
          missions.map(mission => {
            const completed = mission.status === 'completed';
            return (
              <View key={mission.id} style={h.missionCard}>
                <View style={styles.row}>
                  <Text style={[h.missionTitle, completed && h.missionTitleDone]}>{mission.title}</Text>
                  <View style={[h.statusPill, { backgroundColor: completed ? COLORS.greenLight : COLORS.goldLight }]}>
                    <Text style={[h.statusText, { color: completed ? COLORS.greenDark : '#8B571E' }]}>
                      {completed ? 'Selesai' : 'Belum selesai'}
                    </Text>
                  </View>
                </View>
                <Text style={h.missionDate}>{new Date(mission.created_at).toLocaleDateString('id-ID')}</Text>
                <View style={h.missionActions}>
                  <Pressable
                    disabled={missionActionId === mission.id || mission.id.startsWith('temp-')}
                    onPress={() => void handleToggleMission(mission)}
                    style={[h.missionButton, { backgroundColor: completed ? COLORS.surface : COLORS.greenLight }]}
                  >
                    <Text style={h.missionButtonText}>
                      {completed ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={missionActionId === mission.id || mission.id.startsWith('temp-')}
                    onPress={() => handleDeleteMission(mission)}
                    style={[h.missionButton, { backgroundColor: COLORS.redLight }]}
                  >
                    <Text style={[h.missionButtonText, { color: COLORS.red }]}>Hapus</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </View>

      <Text style={styles.footerNote}>
        AgrobioStore · Kebutuhan pertanian dalam satu genggaman.{'\n'}© 2026 AgrobioStore
      </Text>
    </ScrollView>
  );
}

function labelKey(label: string): string {
  return label;
}

const h = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonText: { fontSize: 18 },
  unreadBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: COLORS.cream,
  },
  unreadBadgeText: { color: COLORS.white, fontSize: 9, fontWeight: '800' },
  greetingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  greeting: { color: COLORS.greenDark, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  greetingSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  roleChip: {
    backgroundColor: COLORS.greenLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  roleChipAdmin: { backgroundColor: COLORS.goldLight },
  roleChipText: { color: COLORS.greenDark, fontSize: 11, fontWeight: '800' },
  roleChipTextAdmin: { color: '#80551F' },
  logoutButton: { marginLeft: 10, paddingVertical: 5, paddingHorizontal: 4 },
  logoutText: { color: COLORS.red, fontSize: 12, fontWeight: '700' },
  adminBanner: {
    backgroundColor: COLORS.greenDark,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  adminEyebrow: { color: '#E0A54A', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  adminTitle: { color: COLORS.white, fontSize: 16, fontWeight: '800', marginTop: 5 },
  adminText: { color: '#CDE8D3', fontSize: 11.5, lineHeight: 17, marginTop: 4 },
  adminArrow: { color: COLORS.white, fontSize: 30, fontWeight: '300', marginLeft: 10 },
  heroButton: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.white,
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 10,
    marginTop: 14,
  },
  heroButtonText: { color: COLORS.greenDark, fontWeight: '800', fontSize: 12 },
  quickRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  quickTile: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  quickIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickIcon: { fontSize: 19 },
  quickLabel: { color: COLORS.greenDark, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  quickDesc: { color: COLORS.muted, fontSize: 9, marginTop: 2, textAlign: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionMeta: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  catalogNote: { color: COLORS.muted, fontSize: 11, marginTop: -8, marginBottom: 12 },
  panel: {
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 18,
  },
  panelTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  panelSub: { color: COLORS.muted, fontSize: 11.5, marginTop: 3 },
  linkText: { color: COLORS.green, fontWeight: '800', fontSize: 12 },
  centerBox: { paddingVertical: 20, alignItems: 'center' },
  errorBox: { backgroundColor: COLORS.redLight, padding: 12, borderRadius: 12, marginTop: 12 },
  errorTitle: { color: COLORS.red, fontWeight: '800', fontSize: 12 },
  errorText: { color: COLORS.red, fontSize: 12, marginTop: 4, lineHeight: 18 },
  emptyBox: { paddingVertical: 22, alignItems: 'center' },
  emptyTitle: { color: COLORS.text, fontWeight: '800', fontSize: 14 },
  emptyText: { color: COLORS.muted, fontSize: 12, marginTop: 3, textAlign: 'center' },
  orderCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
    marginTop: 12,
    backgroundColor: COLORS.surface,
  },
  orderId: { color: COLORS.text, fontWeight: '800', fontSize: 13.5 },
  statusPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  statusText: { fontSize: 10, fontWeight: '800' },
  orderItems: { color: COLORS.text, fontSize: 12, marginTop: 7, lineHeight: 18 },
  orderAddress: { color: COLORS.muted, fontSize: 11.5, marginTop: 3, lineHeight: 17 },
  orderMeta: { color: COLORS.muted, fontSize: 11 },
  orderTotal: { color: COLORS.greenDark, fontWeight: '900', fontSize: 16 },
  orderDate: { color: COLORS.muted, fontSize: 10.5, marginTop: 4 },
  cancelButton: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.goldLight,
    borderRadius: 9,
    paddingVertical: 8,
    paddingHorizontal: 11,
    marginTop: 10,
  },
  cancelButtonText: { color: '#8B571E', fontWeight: '800', fontSize: 11 },
  moreButton: { alignItems: 'center', paddingVertical: 10, marginTop: 4 },
  missionCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    padding: 12,
    marginTop: 10,
    backgroundColor: COLORS.surface,
  },
  missionTitle: { color: COLORS.text, fontWeight: '700', fontSize: 13, flex: 1, paddingRight: 8 },
  missionTitleDone: { textDecorationLine: 'line-through', color: COLORS.muted },
  missionDate: { color: COLORS.muted, fontSize: 10.5, marginTop: 4 },
  missionActions: { flexDirection: 'row', gap: 8, marginTop: 9, flexWrap: 'wrap' },
  missionButton: { borderRadius: 9, paddingVertical: 8, paddingHorizontal: 10 },
  missionButtonText: { color: COLORS.greenDark, fontWeight: '800', fontSize: 11 },
});
