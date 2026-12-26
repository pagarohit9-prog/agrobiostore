import { useLocalSearchParams, router } from 'expo-router';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { PRODUCTS, formatRupiah } from '@/constants/products';
import { COLORS, styles } from '@/constants/styles';
import { useCart } from '@/context/CartContext';

export default function ProductDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const product = PRODUCTS.find(item => item.id === params.id);
  const { addItem } = useCart();

  if (!product) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.pageTitle}>Produk tidak ditemukan</Text>
        <Text style={styles.muted}>Produk yang kamu cari mungkin sudah tidak tersedia.</Text>
        <Pressable onPress={() => router.replace('/')} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Kembali ke Katalog</Text>
        </Pressable>
      </View>
    );
  }

  const handleAddToCart = () => {
    addItem(product);
    Alert.alert('Ditambahkan ke Keranjang', `${product.name} siap dipesan.`, [
      { text: 'Lanjut belanja', onPress: () => router.back() },
      { text: 'Lihat keranjang', onPress: () => router.push('/cart') },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: COLORS.green, fontWeight: '700', marginBottom: 16 }}>‹ Kembali</Text>
      </Pressable>
      <View style={{ backgroundColor: COLORS.greenLight, height: 190, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 82 }}>{product.icon}</Text>
      </View>
      <View style={[styles.row, { marginTop: 18 }]}>
        <Text style={[styles.categoryLabel, { marginBottom: 0 }]}>{product.category}</Text>
        <View style={[styles.badgePill, product.stock > 0 ? null : { backgroundColor: COLORS.redLight }]}>
          <Text style={[styles.badgePillText, product.stock > 0 ? null : { color: COLORS.red }]}>
            {product.stock > 0 ? `Stok tersedia: ${product.stock}` : 'Stok habis'}
          </Text>
        </View>
      </View>
      <Text style={[styles.pageTitle, { marginTop: 8 }]}>{product.name}</Text>
      <Text style={{ color: COLORS.greenDark, fontSize: 23, fontWeight: '800', marginVertical: 6 }}>
        {formatRupiah(product.price)}
      </Text>
      <Text style={styles.muted}>Satuan: {product.unit}</Text>

      <View style={styles.panel}>
        <Text style={{ fontWeight: '800', fontSize: 15, color: COLORS.text, marginBottom: 8 }}>Deskripsi Produk</Text>
        <Text style={styles.muted}>{product.description}</Text>
      </View>

      <View style={styles.panel}>
        <Text style={{ fontWeight: '800', fontSize: 15, color: COLORS.text, marginBottom: 8 }}>Pengiriman &amp; Layanan</Text>
        <Text style={styles.muted}>
          Pesanan dikirim dari mitra AgrobioStore ke alamat yang kamu isi saat checkout. Periksa kelengkapan produk saat pesanan diterima.
        </Text>
      </View>

      <Pressable onPress={handleAddToCart} style={[styles.primaryButton, product.stock <= 0 ? { opacity: 0.5 } : null]} disabled={product.stock <= 0}>
        <Text style={styles.primaryButtonText}>+ Tambahkan ke Keranjang</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/cart')} style={styles.secondaryButton}>
        <Text style={styles.secondaryButtonText}>Lihat Keranjang</Text>
      </Pressable>
    </ScrollView>
  );
}
