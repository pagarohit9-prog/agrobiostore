import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { formatRupiah } from '@/constants/products';
import { COLORS, styles } from '@/constants/styles';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { createOrder } from '@/services/orderService';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';
import {
  ensureNotificationChannelAndPermission,
  scheduleDelayedAgroNotification,
} from '@/services/notificationService';

type PaymentMethod = 'Transfer bank' | 'Bayar di Tempat (COD)';

const PAYMENT_METHODS: Array<{ value: PaymentMethod; desc: string }> = [
  { value: 'Transfer bank', desc: 'Pembayaran melalui transfer ke rekening AgrobioStore.' },
  { value: 'Bayar di Tempat (COD)', desc: 'Bayar tunai saat pesanan diterima di alamat tujuan.' },
];

export default function CheckoutScreen() {
  const { items, totalPrice, totalItems, clearCart, savedFieldAddress } = useCart();
  const { user } = useAuth();
  const [buyerName, setBuyerName] = useState(String(user?.user_metadata?.callsign ?? ''));
  const [address, setAddress] = useState(savedFieldAddress);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Transfer bank');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (savedFieldAddress && !address.trim()) {
      setAddress(savedFieldAddress);
    }
  }, [savedFieldAddress, address]);

  const submitOrder = async () => {
    if (!buyerName.trim() || !address.trim()) {
      Alert.alert('Data belum lengkap', 'Isi nama penerima dan alamat pengiriman terlebih dahulu.');
      return;
    }
    if (!user) {
      Alert.alert('Sesi tidak ditemukan', 'Silakan masuk kembali sebelum membuat pesanan.');
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    const orderedItems = totalItems;
    const orderedTotal = totalPrice;

    try {
      const order = await createOrder({
        userId: user.id,
        buyerName: buyerName.trim(),
        deliveryAddress: address.trim(),
        paymentMethod,
        items: items.map(item => ({
          product_id: item.product.id,
          name: item.product.name,
          unit: item.product.unit,
          price: item.product.price,
          quantity: item.quantity,
        })),
        totalAmount: orderedTotal,
      });

      const perm = await ensureNotificationChannelAndPermission();
      if (perm.granted) {
        await scheduleDelayedAgroNotification(
          `Pesanan #${order.id.slice(0, 8).toUpperCase()} Sedang Disiapkan 🌿`,
          `Pesanan ${orderedItems} barang senilai ${formatRupiah(orderedTotal)} sedang kami proses.`,
          5,
          { screen: '/', orderId: order.id },
        );
      }
      await triggerSuccessHaptic();
      clearCart();
      router.replace('/');
      Alert.alert(
        'Pesanan Berhasil Dibuat',
        `Pesanan #${order.id.slice(0, 8).toUpperCase()} senilai ${formatRupiah(orderedTotal)} sudah kami terima dan akan segera diproses.`,
      );
    } catch (requestError: unknown) {
      Alert.alert(
        'Pesanan gagal dibuat',
        requestError instanceof Error ? requestError.message : 'Periksa koneksi internet lalu coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.pageTitle}>Keranjang masih kosong</Text>
        <Text style={styles.muted}>Tambahkan produk ke keranjang sebelum melakukan checkout.</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.replace('/')}>
          <Text style={styles.primaryButtonText}>Kembali ke Katalog</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.pageTitle}>Konfirmasi Pesanan</Text>
      <Text style={styles.muted}>Periksa kembali alamat dan metode pembayaran sebelum memesan.</Text>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontWeight: '800', marginBottom: 8 }}>Nama Penerima</Text>
        <TextInput
          value={buyerName}
          onChangeText={setBuyerName}
          placeholder="Masukkan nama penerima"
          placeholderTextColor="#87938A"
          style={styles.search}
        />
        <View style={[styles.row, { marginBottom: 8 }]}>
          <Text style={{ color: COLORS.text, fontWeight: '800' }}>Alamat Pengiriman</Text>
          <Pressable
            onPress={() => {
              void triggerLightHaptic();
              router.push('/device-location');
            }}
          >
            <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 12 }}>📍 Ambil dari GPS</Text>
          </Pressable>
        </View>
        <TextInput
          value={address}
          onChangeText={setAddress}
          placeholder="Tulis alamat lengkap: desa, kecamatan, kota"
          placeholderTextColor="#87938A"
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          style={[styles.search, { minHeight: 85 }]}
        />

        <Text style={{ color: COLORS.text, fontWeight: '800', marginTop: 4, marginBottom: 8 }}>Metode Pembayaran</Text>
        {PAYMENT_METHODS.map(method => {
          const active = paymentMethod === method.value;
          return (
            <Pressable
              key={method.value}
              onPress={() => setPaymentMethod(method.value)}
              style={[
                styles.row,
                {
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: active ? COLORS.green : COLORS.border,
                  marginBottom: 8,
                  backgroundColor: active ? '#F0F7F1' : COLORS.white,
                },
              ]}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 13 }}>{method.value}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>{method.desc}</Text>
              </View>
              <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 16 }}>{active ? '●' : '○'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontWeight: '800', marginBottom: 10 }}>Ringkasan Pesanan</Text>
        {items.map(item => (
          <View key={item.product.id} style={[styles.row, { marginBottom: 7 }]}>
            <Text style={{ color: COLORS.text, fontSize: 12.5, flex: 1, paddingRight: 8 }}>
              {item.product.name} ×{item.quantity}
            </Text>
            <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 12.5 }}>
              {formatRupiah(item.product.price * item.quantity)}
            </Text>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.muted}>Total produk ({totalItems} barang)</Text>
          <Text style={{ color: COLORS.greenDark, fontWeight: '800', fontSize: 18 }}>{formatRupiah(totalPrice)}</Text>
        </View>
      </View>

      <Pressable
        disabled={submitting}
        onPress={() => void submitOrder()}
        style={[styles.primaryButton, { opacity: submitting ? 0.65 : 1 }]}
      >
        {submitting ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.primaryButtonText}>Buat Pesanan</Text>}
      </Pressable>
      <Text style={styles.footerNote}>
        Dengan membuat pesanan, kamu menyetujui ketentuan layanan AgrobioStore.
      </Text>
    </ScrollView>
  );
}
