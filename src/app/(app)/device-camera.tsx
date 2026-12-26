import { useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { COLORS, styles } from '@/constants/styles';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';
import type { CapturedFieldPhoto } from '@/types/device';

export default function DeviceCameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedFieldPhoto | null>(null);
  const cameraRef = useRef<CameraView | null>(null);

  function toggleCameraFacing() {
    void triggerLightHaptic();
    setFacing(current => (current === 'back' ? 'front' : 'back'));
  }

  async function handleTakePhoto() {
    if (!cameraRef.current || !cameraReady) {
      Alert.alert('Kamera belum siap', 'Tunggu sebentar hingga pratinjau kamera aktif.');
      return;
    }

    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      setCapturedPhoto({
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
        facing,
        capturedAt: new Date().toLocaleTimeString('id-ID'),
      });
      await triggerSuccessHaptic();
    } catch (error: unknown) {
      Alert.alert(
        'Gagal mengambil foto',
        error instanceof Error ? error.message : 'Pastikan dijalankan pada perangkat dengan kamera.',
      );
    }
  }

  if (!permission) {
    return (
      <View style={[styles.screen, c.centerBox]}>
        <Text style={styles.muted}>Memeriksa izin kamera...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.screen, c.centerBox]}>
        <View style={[styles.panel, { width: '100%' }]}>
          <Text style={styles.pageTitle}>Akses Kamera</Text>
          <Text style={styles.muted}>
            AgrobioStore membutuhkan izin kamera untuk mendokumentasikan kondisi daun, tanah, atau bukti penerimaan barang.
          </Text>
          <Pressable onPress={() => void requestPermission()} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Izinkan Kamera</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Kamera Tanaman</Text>
      <Text style={styles.muted}>Foto kondisi tanaman untuk dokumentasi lahan.</Text>

      <View style={c.cameraFrame}>
        <CameraView
          ref={cameraRef}
          style={{ flex: 1 }}
          facing={facing}
          onCameraReady={() => setCameraReady(true)}
        />
      </View>

      <View style={c.actionRow}>
        <Pressable onPress={toggleCameraFacing} style={[styles.secondaryButton, c.actionBtn]}>
          <Text style={styles.secondaryButtonText}>🔄 Ganti Kamera</Text>
        </Pressable>
        <Pressable onPress={() => void handleTakePhoto()} style={[styles.primaryButton, c.actionBtn]}>
          <Text style={styles.primaryButtonText}>📸 Ambil Foto</Text>
        </Pressable>
      </View>

      {capturedPhoto ? (
        <View style={styles.panel}>
          <View style={styles.row}>
            <Text style={c.previewTitle}>Foto Terakhir</Text>
            <Text style={styles.muted}>{capturedPhoto.capturedAt}</Text>
          </View>
          <Image source={{ uri: capturedPhoto.uri }} style={c.previewImage} resizeMode="cover" />
          <Text style={[styles.muted, { marginTop: 8, fontSize: 11 }]}>
            Resolusi {capturedPhoto.width} × {capturedPhoto.height} px
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const c = StyleSheet.create({
  centerBox: { justifyContent: 'center', alignItems: 'center', padding: 20 },
  cameraFrame: {
    height: 360,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0F2217',
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  actionBtn: { flex: 1, marginTop: 12 },
  previewTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: 14,
    marginTop: 10,
    backgroundColor: COLORS.greenLight,
  },
});
