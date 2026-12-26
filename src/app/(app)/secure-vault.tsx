import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { COLORS, styles } from '@/constants/styles';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

const STORAGE_TEST_KEY = 'agrobiostore_secure_storage_check';
const STORAGE_TEST_VALUE = 'agrobiostore-secure-storage-ok';

type CheckState = 'idle' | 'success' | 'warning' | 'error';

export default function SecureVaultScreen() {
  const { user, session, isConfigured } = useAuth();
  const [loading, setLoading] = useState(false);
  const [checkState, setCheckState] = useState<CheckState>('idle');
  const [message, setMessage] = useState('Periksa keamanan untuk melihat status sesi dan penyimpanan akun.');
  const [storageStatus, setStorageStatus] = useState(Platform.OS === 'web' ? 'Mode pratinjau browser' : 'Belum diperiksa');
  const [sessionStatus, setSessionStatus] = useState(session ? 'Sesi aktif' : 'Belum diverifikasi');

  const checkAccountSecurity = useCallback(async () => {
    setLoading(true);
    setCheckState('idle');
    try {
      if (!isSupabaseConfigured || !supabase) {
        setSessionStatus('Supabase belum dikonfigurasi');
        setStorageStatus(Platform.OS === 'web' ? 'Penyimpanan sementara browser' : 'Belum dapat diperiksa');
        setCheckState('warning');
        setMessage('Konfigurasi Supabase belum tersedia. Periksa EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY.');
        return;
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const activeSession = data.session;
      const sameAccount = Boolean(activeSession?.user?.id && activeSession.user.id === user?.id);
      setSessionStatus(activeSession && sameAccount ? 'Sesi akun aktif dan sesuai' : activeSession ? 'Sesi tersedia; akun perlu disinkronkan' : 'Tidak ada sesi aktif');

      if (Platform.OS === 'web') {
        setStorageStatus('Fallback memori browser (pratinjau)');
        setCheckState('warning');
        setMessage('Akun dapat diperiksa, tetapi browser localhost menggunakan penyimpanan sementara di memori. Untuk membuktikan SecureStore terenkripsi, jalankan aplikasi pada perangkat Android/iOS.');
      } else {
        const available = await SecureStore.isAvailableAsync();
        setStorageStatus(available ? 'SecureStore tersedia pada perangkat' : 'SecureStore tidak tersedia');
        setCheckState(available && activeSession && sameAccount ? 'success' : 'warning');
        setMessage(available && activeSession && sameAccount
          ? 'Sesi AgrobioStore terdeteksi dan SecureStore tersedia. Data sesi dikelola oleh Supabase Auth, bukan ditampilkan di halaman ini.'
          : 'Pemeriksaan selesai. Pastikan pengguna sudah login dan perangkat mendukung SecureStore.');
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Pemeriksaan keamanan gagal.';
      setCheckState('error');
      setMessage(detail);
      Alert.alert('Pemeriksaan keamanan', detail);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  const testDeviceStorage = async () => {
    setLoading(true);
    try {
      if (Platform.OS === 'web') {
        setCheckState('warning');
        setMessage('Tes SecureStore perangkat tidak dapat dibuktikan dari browser. Buka aplikasi di HP melalui Expo Go atau build Android/iOS.');
        return;
      }
      const available = await SecureStore.isAvailableAsync();
      if (!available) throw new Error('SecureStore tidak tersedia pada perangkat ini.');
      await SecureStore.setItemAsync(STORAGE_TEST_KEY, STORAGE_TEST_VALUE);
      const readBack = await SecureStore.getItemAsync(STORAGE_TEST_KEY);
      await SecureStore.deleteItemAsync(STORAGE_TEST_KEY);
      if (readBack !== STORAGE_TEST_VALUE) throw new Error('Nilai uji tidak cocok saat dibaca kembali.');
      setStorageStatus('Uji simpan, baca, dan hapus berhasil');
      setCheckState('success');
      setMessage('Berhasil: data uji disimpan secara aman, dibaca kembali, lalu dihapus. Sesi login asli tidak disentuh.');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Tes penyimpanan gagal.';
      setCheckState('error');
      setMessage(detail);
      Alert.alert('Tes penyimpanan', detail);
    } finally {
      setLoading(false);
    }
  };

  const statusColor = checkState === 'success' ? COLORS.green : checkState === 'error' ? COLORS.red : COLORS.orange;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={[styles.panel, { marginTop: 0 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 15, backgroundColor: COLORS.greenLight, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 25 }}>🛡️</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: '800' }}>Keamanan Akun</Text>
            <Text style={styles.muted}>Perlindungan sesi login AgrobioStore</Text>
          </View>
        </View>
        <Text style={[styles.muted, { marginTop: 14 }]}>AgrobioStore menggunakan Supabase Auth untuk mengelola sesi pengguna. Pada Android/iOS, penyimpanan sesi diarahkan ke Expo SecureStore agar data autentikasi disimpan secara terenkripsi.</Text>
      </View>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>Ringkasan keamanan</Text>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.muted}>Akun</Text>
          <Text style={{ color: COLORS.text, fontWeight: '700', maxWidth: '65%' }} numberOfLines={1}>{user?.email ?? user?.user_metadata?.callsign ?? 'Belum login'}</Text>
        </View>
        <View style={[styles.row, { marginTop: 13 }]}>
          <Text style={styles.muted}>Status sesi</Text>
          <Text style={{ color: session ? COLORS.green : COLORS.orange, fontWeight: '700', maxWidth: '65%', textAlign: 'right' }}>{sessionStatus}</Text>
        </View>
        <View style={[styles.row, { marginTop: 13 }]}>
          <Text style={styles.muted}>Penyimpanan</Text>
          <Text style={{ color: COLORS.text, fontWeight: '700', maxWidth: '65%', textAlign: 'right' }}>{storageStatus}</Text>
        </View>
        <View style={[styles.row, { marginTop: 13 }]}>
          <Text style={styles.muted}>Layanan akun</Text>
          <Text style={{ color: isConfigured ? COLORS.green : COLORS.red, fontWeight: '700' }}>{isConfigured ? 'Supabase terhubung' : 'Belum dikonfigurasi'}</Text>
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>Pemeriksaan perangkat</Text>
        <Text style={[styles.muted, { marginTop: 6 }]}>Periksa sesi akun atau lakukan tes simpan–baca–hapus data sementara. Tes ini tidak mengubah token maupun sesi login pengguna.</Text>
        <Pressable disabled={loading} onPress={() => void checkAccountSecurity()} style={[styles.primaryButton, { opacity: loading ? 0.6 : 1 }]}>
          <Text style={styles.primaryButtonText}>Periksa keamanan akun</Text>
        </Pressable>
        <Pressable disabled={loading} onPress={() => void testDeviceStorage()} style={[styles.secondaryButton, { opacity: loading ? 0.6 : 1 }]}>
          <Text style={styles.secondaryButtonText}>Uji penyimpanan aman perangkat</Text>
        </Pressable>
        {loading ? <ActivityIndicator color={COLORS.green} style={{ marginTop: 14 }} /> : null}
      </View>

      <View style={[styles.panel, { borderColor: checkState === 'idle' ? COLORS.border : statusColor }]}>
        <Text style={{ color: COLORS.text, fontWeight: '800', marginBottom: 6 }}>Hasil pemeriksaan</Text>
        <Text style={{ color: checkState === 'idle' ? COLORS.muted : statusColor, fontWeight: '700', marginBottom: 6 }}>
          {checkState === 'success' ? '✓ Pemeriksaan berhasil' : checkState === 'error' ? 'Pemeriksaan gagal' : checkState === 'warning' ? 'Perlu perhatian' : 'Menunggu pemeriksaan'}
        </Text>
        <Text style={styles.muted}>{message}</Text>
      </View>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontWeight: '800', marginBottom: 6 }}>Informasi privasi</Text>
        <Text style={styles.muted}>AgrobioStore tidak menampilkan access token atau refresh token ke layar. Data pesanan dan produk tetap dikelola oleh database Supabase; SecureStore digunakan untuk penyimpanan sesi autentikasi pada perangkat yang mendukungnya. Pada browser, aplikasi memakai fallback memori untuk pratinjau dan bukan bukti penyimpanan terenkripsi perangkat.</Text>
      </View>
    </ScrollView>
  );
}
