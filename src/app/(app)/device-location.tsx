import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { COLORS, styles } from '@/constants/styles';
import { useCart } from '@/context/CartContext';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';

export default function DeviceLocationScreen() {
  const { setSavedFieldAddress } = useCart();
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [resolvedAddress, setResolvedAddress] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string>('');

  async function getLocation() {
    setErrorText('');
    setLoading(true);
    await triggerLightHaptic();

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== Location.PermissionStatus.GRANTED) {
        await triggerWarningHaptic();
        setErrorText('Izin akses lokasi diperlukan untuk mengambil titik lahan.');
        Alert.alert('Izin Lokasi Diperlukan', 'Aktifkan izin lokasi agar titik lahan dapat dibaca.');
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(currentLocation);

      try {
        const places = await Location.reverseGeocodeAsync({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        });
        const first = places[0];
        if (first) {
          const parts = [first.street, first.district, first.city, first.region].filter(Boolean);
          setResolvedAddress(parts.join(', '));
        }
      } catch {
        setResolvedAddress('');
      }

      await triggerSuccessHaptic();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Gagal membaca lokasi perangkat.';
      setErrorText(message);
      Alert.alert('Lokasi Gagal Dimuat', message);
    } finally {
      setLoading(false);
    }
  }

  function applyLocationToCheckout() {
    if (!location) return;
    const coordText = `Koordinat lahan (${location.coords.latitude.toFixed(5)}, ${location.coords.longitude.toFixed(5)})`;
    const fullAddress = resolvedAddress ? `${resolvedAddress} (${location.coords.latitude.toFixed(5)}, ${location.coords.longitude.toFixed(5)})` : coordText;
    setSavedFieldAddress(fullAddress);
    void triggerSuccessHaptic();
    Alert.alert(
      'Alamat Disimpan',
      'Alamat dari lokasi ini akan terisi otomatis di halaman Checkout.',
      [
        { text: 'Tetap di sini', style: 'cancel' },
        { text: 'Ke Checkout', onPress: () => router.push('/checkout') },
      ],
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Lokasi Lahan</Text>
      <Text style={styles.muted}>
        Gunakan lokasi saat ini untuk mengisi alamat pengiriman atau menandai titik lahanmu.
      </Text>

      <View style={styles.panel}>
        <Pressable
          style={[styles.primaryButton, { marginTop: 0, opacity: loading ? 0.7 : 1 }]}
          onPress={() => void getLocation()}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryButtonText}>📍 Ambil Lokasi Saat Ini</Text>
          )}
        </Pressable>

        {errorText ? (
          <View style={l.errorBox}>
            <Text style={l.errorText}>{errorText}</Text>
          </View>
        ) : null}
      </View>

      {location ? (
        <View style={styles.panel}>
          <View style={styles.row}>
            <Text style={l.resultHeading}>Lokasi Terdeteksi</Text>
            <View style={styles.badgePill}>
              <Text style={styles.badgePillText}>✓ GPS Aktif</Text>
            </View>
          </View>
          <View style={styles.divider} />

          {resolvedAddress ? (
            <>
              <Text style={l.label}>Alamat Perkiraan</Text>
              <Text style={l.value}>{resolvedAddress}</Text>
            </>
          ) : null}

          <View style={l.coordRow}>
            <View style={{ flex: 1 }}>
              <Text style={l.label}>Latitude</Text>
              <Text style={l.value}>{location.coords.latitude.toFixed(6)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={l.label}>Longitude</Text>
              <Text style={l.value}>{location.coords.longitude.toFixed(6)}</Text>
            </View>
          </View>

          <Text style={l.label}>Akurasi</Text>
          <Text style={l.value}>
            {location.coords.accuracy !== null ? `${location.coords.accuracy.toFixed(1)} meter` : 'Tidak tersedia'}
          </Text>

          <Pressable onPress={applyLocationToCheckout} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Gunakan untuk Alamat Checkout</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

const l = StyleSheet.create({
  resultHeading: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  label: { color: COLORS.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 10 },
  value: { color: COLORS.greenDark, fontSize: 15, fontWeight: '800', marginTop: 2 },
  coordRow: { flexDirection: 'row', gap: 12 },
  errorBox: { backgroundColor: COLORS.redLight, borderRadius: 10, padding: 10, marginTop: 12 },
  errorText: { color: COLORS.red, fontSize: 12, lineHeight: 18 },
});
