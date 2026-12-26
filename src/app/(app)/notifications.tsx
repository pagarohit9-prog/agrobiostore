import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { COLORS, styles } from '@/constants/styles';
import { cancelScheduledReminder, registerForPushNotifications, scheduleLocalReminder } from '@/services/notificationService';

export default function NotificationsScreen() {
  const [token, setToken] = useState('');
  const [scheduledId, setScheduledId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Notifikasi AgrobioStore siap diatur.');

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try { await task(); }
    catch (error) {
      const message = error instanceof Error ? error.message : 'Terjadi kesalahan notifikasi.';
      setStatus(message);
      Alert.alert('Notifikasi AgrobioStore', message);
    } finally { setBusy(false); }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Pusat Notifikasi</Text>
      <Text style={styles.muted}>Pantau aktivitas belanja dan dapatkan pengingat penting untuk kebutuhan pertanian Anda.</Text>

      <View style={[styles.panel, { backgroundColor: COLORS.greenDark, borderColor: COLORS.greenDark }]}>
        <Text style={{ color: '#CDE8D3', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 }}>AGROBIOSTORE UPDATE</Text>
        <Text style={{ color: COLORS.white, fontSize: 19, fontWeight: '800', marginTop: 7 }}>Informasi penting, langsung ke genggaman.</Text>
        <Text style={{ color: '#E4F1E6', fontSize: 12, lineHeight: 18, marginTop: 6 }}>Aktifkan notifikasi agar tidak melewatkan informasi pesanan dan pengingat aktivitas pertanian.</Text>
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 22, marginBottom: 2 }]}>Jenis pemberitahuan</Text>
      <View style={styles.panel}>
        <View style={styles.row}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 15 }}>📦 Status pesanan</Text>
            <Text style={[styles.muted, { marginTop: 4 }]}>Konfirmasi pesanan berhasil dibuat dan pembaruan status pesanan.</Text>
          </View>
          <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 11 }}>AKTIVITAS</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 15 }}>🌱 Pengingat perawatan</Text>
            <Text style={[styles.muted, { marginTop: 4 }]}>Pengingat untuk memeriksa tanaman dan jadwal perawatan lahan.</Text>
          </View>
          <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 11 }}>PENGINGAT</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 15 }}>🛒 Informasi belanja</Text>
            <Text style={[styles.muted, { marginTop: 4 }]}>Informasi terkait produk dan aktivitas belanja di AgrobioStore.</Text>
          </View>
          <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 11 }}>INFO</Text>
        </View>
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 22, marginBottom: 2 }]}>Pengaturan perangkat</Text>
      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>🔔 Aktifkan notifikasi AgrobioStore</Text>
        <Text style={[styles.muted, { marginTop: 5 }]}>Daftarkan perangkat untuk menerima pemberitahuan. Pada Android, aplikasi juga menyiapkan saluran notifikasi khusus.</Text>
        <Pressable disabled={busy} style={styles.primaryButton} onPress={() => void run(async () => {
          const value = await registerForPushNotifications();
          setToken(value);
          setStatus('Perangkat berhasil terdaftar. Token push sudah tersedia.');
        })}>
          <Text style={styles.primaryButtonText}>{token ? 'Perbarui pendaftaran perangkat' : 'Aktifkan & daftarkan perangkat'}</Text>
        </Pressable>
        {token ? <>
          <Text style={{ color: COLORS.text, fontWeight: '700', marginTop: 14, marginBottom: 6 }}>Token perangkat</Text>
          <Text selectable style={{ color: COLORS.greenDark, fontSize: 11, lineHeight: 18 }}>{token}</Text>
          <Pressable style={styles.secondaryButton} onPress={() => void Clipboard.setStringAsync(token)}><Text style={styles.secondaryButtonText}>Salin token perangkat</Text></Pressable>
        </> : null}
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 22, marginBottom: 2 }]}>Pengingat perawatan tanaman</Text>
      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>🌿 Jadwalkan pengingat</Text>
        <Text style={[styles.muted, { marginTop: 5 }]}>Contoh pengingat lokal: aplikasi akan mengingatkan Anda untuk memeriksa kondisi tanaman. Pengingat ini tetap dijadwalkan oleh perangkat.</Text>
        <Pressable disabled={busy} style={styles.primaryButton} onPress={() => void run(async () => {
          const id = await scheduleLocalReminder('Waktunya memeriksa tanaman 🌱', 'Periksa kondisi tanaman dan pastikan kebutuhan air serta perawatannya terpenuhi.', 10, { screen: '/notifications', source: 'plant-care-reminder' });
          setScheduledId(id);
          setStatus('Pengingat perawatan dijadwalkan untuk 10 detik lagi.');
        })}>
          <Text style={styles.primaryButtonText}>Jadwalkan pengingat 10 detik</Text>
        </Pressable>
        <Pressable disabled={busy || !scheduledId} style={[styles.secondaryButton, { opacity: scheduledId ? 1 : 0.45 }]} onPress={() => void run(async () => {
          if (!scheduledId) return;
          await cancelScheduledReminder(scheduledId);
          setScheduledId(null);
          setStatus('Pengingat perawatan berhasil dibatalkan.');
        })}>
          <Text style={styles.secondaryButtonText}>Batalkan pengingat terjadwal</Text>
        </Pressable>
        {scheduledId ? <Text style={[styles.muted, { marginTop: 8, fontSize: 11 }]}>ID pengingat: {scheduledId}</Text> : null}
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 22, marginBottom: 2 }]}>Uji pemberitahuan jarak jauh</Text>
      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>☁️ Kirim update pesanan dari cloud</Text>
        <Text style={[styles.muted, { marginTop: 5 }]}>Gunakan token perangkat di atas pada Expo Push Tool. Payload berikut mengarahkan pengguna kembali ke halaman pesanan AgrobioStore saat notifikasi diketuk.</Text>
        <View style={{ backgroundColor: COLORS.cream, borderRadius: 10, padding: 12, marginTop: 10 }}>
          <Text selectable style={{ color: COLORS.text, fontSize: 11, lineHeight: 18 }}>{'{\n  "screen": "/",\n  "source": "order-update",\n  "orderId": "ORD-DEMO-001",\n  "message": "Status pesanan Anda telah diperbarui"\n}'}</Text>
        </View>
        <Pressable style={styles.secondaryButton} onPress={() => void Clipboard.setStringAsync('{"screen":"/","source":"order-update","orderId":"ORD-DEMO-001","message":"Status pesanan Anda telah diperbarui"}')}><Text style={styles.secondaryButtonText}>Salin payload update pesanan</Text></Pressable>
      </View>

      <View style={[styles.panel, { backgroundColor: COLORS.greenLight, borderColor: COLORS.greenLight }]}>
        <View style={styles.row}>
          <Text style={{ color: COLORS.greenDark, fontWeight: '800' }}>Status notifikasi</Text>
          {busy ? <ActivityIndicator color={COLORS.green} /> : <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 11 }}>SIAP</Text>}
        </View>
        <Text style={{ color: COLORS.greenDark, fontSize: 12, lineHeight: 18, marginTop: 6 }}>{status}</Text>
      </View>
      <Text style={styles.footerNote}>Push jarak jauh memerlukan perangkat fisik, izin notifikasi, EAS projectId, serta kredensial FCM/APNs. Pengiriman cloud diuji melalui Expo Push Tool.</Text>
    </ScrollView>
  );
}
