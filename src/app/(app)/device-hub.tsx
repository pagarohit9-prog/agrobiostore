import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { COLORS, styles } from '@/constants/styles';
import {
  formatNetworkTypeLabel,
  readNetworkDiagnostics,
  triggerLightHaptic,
} from '@/services/deviceFeedbackService';
import type { NetworkDiagnostics } from '@/types/device';

const MENU_ITEMS = [
  {
    icon: '📍',
    title: 'Lokasi Lahan',
    desc: 'Ambil titik GPS lahan untuk alamat pengiriman.',
    route: '/device-location',
  },
  {
    icon: '📷',
    title: 'Kamera Tanaman',
    desc: 'Dokumentasikan kondisi daun, tanah, atau hasil panen.',
    route: '/device-camera',
  },
  {
    icon: '📄',
    title: 'Dokumen Pertanian',
    desc: 'Simpan catatan budidaya atau bukti transfer.',
    route: '/device-document',
  },
] as const;

export default function DeviceHubScreen() {
  const liveNetwork = Network.useNetworkState();
  const [diagnostics, setDiagnostics] = useState<NetworkDiagnostics | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    void readNetworkDiagnostics().then(setDiagnostics).catch(() => undefined);
  }, []);

  const refreshNetworkStatus = async () => {
    await triggerLightHaptic();
    setChecking(true);
    try {
      setDiagnostics(await readNetworkDiagnostics());
    } finally {
      setChecking(false);
    }
  };

  const isConnected = diagnostics?.isConnected ?? liveNetwork.isConnected ?? false;
  const connectionType = diagnostics?.connectionType ?? formatNetworkTypeLabel(liveNetwork.type);
  const internetReachable =
    diagnostics?.isInternetReachable ?? liveNetwork.isInternetReachable ?? false;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Perangkat &amp; Lahan</Text>
      <Text style={styles.muted}>Alat bantu untuk aktivitas di lapangan — dari lokasi, kamera, hingga dokumen.</Text>

      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={d.cardTitle}>📡 Status Jaringan</Text>
          <View style={[d.statusPill, { backgroundColor: isConnected ? COLORS.greenLight : COLORS.redLight }]}>
            <Text style={[d.statusPillText, { color: isConnected ? COLORS.greenDark : COLORS.red }]}>
              {isConnected ? 'Terhubung' : 'Terputus'}
            </Text>
          </View>
        </View>
        <View style={d.infoBox}>
          <View style={styles.row}>
            <Text style={d.infoLabel}>Jenis Jaringan</Text>
            <Text style={d.infoValue}>{connectionType}</Text>
          </View>
          <View style={[styles.row, { marginTop: 8 }]}>
            <Text style={d.infoLabel}>Akses Internet</Text>
            <Text style={d.infoValue}>{internetReachable ? 'Tersedia' : 'Terbatas'}</Text>
          </View>
          {diagnostics ? (
            <View style={[styles.row, { marginTop: 8 }]}>
              <Text style={d.infoLabel}>Terakhir Dicek</Text>
              <Text style={d.infoValue}>{diagnostics.checkedAt}</Text>
            </View>
          ) : null}
        </View>
        <Pressable onPress={() => void refreshNetworkStatus()} style={styles.secondaryButton} disabled={checking}>
          <Text style={styles.secondaryButtonText}>{checking ? 'Memeriksa...' : 'Periksa Ulang Jaringan'}</Text>
        </Pressable>
      </View>

      <View style={styles.panel}>
        <Text style={d.cardTitle}>🧰 Menu Lahan</Text>
        <Text style={[styles.muted, { marginTop: 4, marginBottom: 6 }]}>
          Pilih fitur yang ingin kamu gunakan di lapangan.
        </Text>
        {MENU_ITEMS.map(item => (
          <Pressable
            key={item.route}
            onPress={() => {
              void triggerLightHaptic();
              router.push(item.route);
            }}
            style={d.menuItem}
          >
            <View style={d.menuIconBox}>
              <Text style={d.menuIcon}>{item.icon}</Text>
            </View>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={d.menuTitle}>{item.title}</Text>
              <Text style={d.menuDesc}>{item.desc}</Text>
            </View>
            <Text style={d.menuArrow}>›</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const d = StyleSheet.create({
  cardTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusPillText: { fontSize: 10.5, fontWeight: '800' },
  infoBox: {
    backgroundColor: COLORS.cream,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  infoLabel: { color: COLORS.muted, fontSize: 11.5 },
  infoValue: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    marginTop: 9,
    backgroundColor: COLORS.surface,
  },
  menuIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  menuIcon: { fontSize: 20 },
  menuTitle: { color: COLORS.text, fontSize: 13.5, fontWeight: '800' },
  menuDesc: { color: COLORS.muted, fontSize: 11, marginTop: 2, lineHeight: 16 },
  menuArrow: { color: COLORS.muted, fontSize: 24, fontWeight: '300' },
});
