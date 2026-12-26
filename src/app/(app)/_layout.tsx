import { Stack } from 'expo-router';
import { COLORS } from '@/constants/styles';

export default function AppLayout() {
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: COLORS.greenDark },
      headerTintColor: '#FFFFFF',
      headerTitleStyle: { fontWeight: '700' },
      contentStyle: { backgroundColor: COLORS.cream },
    }}>
      <Stack.Screen name="index" options={{ title: 'AgrobioStore', headerShown: false }} />
      <Stack.Screen name="products/[id]" options={{ title: 'Detail Produk' }} />
      <Stack.Screen name="cart" options={{ title: 'Keranjang Belanja' }} />
      <Stack.Screen name="checkout/index" options={{ title: 'Konfirmasi Pesanan' }} />
      <Stack.Screen name="weather" options={{ title: 'Info Cuaca Pertanian' }} />
      <Stack.Screen name="secure-vault" options={{ title: 'Keamanan Akun' }} />
      <Stack.Screen name="notifications" options={{ title: 'Pusat Notifikasi' }} />
    </Stack>
  );
}
