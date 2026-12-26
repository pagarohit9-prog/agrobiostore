import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { COLORS, styles } from '@/constants/styles';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';

function formatFileSize(bytes?: number): string {
  if (bytes === undefined) return 'Tidak diketahui';
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function describeDocumentType(mimeType?: string): string {
  if (!mimeType) return 'Dokumen';
  if (mimeType.includes('pdf')) return 'Dokumen PDF';
  if (mimeType.startsWith('image/')) return 'Gambar';
  if (mimeType.includes('word') || mimeType.includes('document')) return 'Dokumen Word';
  if (mimeType.includes('sheet') || mimeType.includes('excel')) return 'Spreadsheet';
  return 'Dokumen';
}

export default function DeviceDocumentScreen() {
  const [document, setDocument] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [lastStatus, setLastStatus] = useState<string>('Belum ada dokumen dipilih.');

  async function pickDocument() {
    await triggerLightHaptic();
    try {
      const result: DocumentPicker.DocumentPickerResult = await DocumentPicker.getDocumentAsync({});
      if (!result.canceled && result.assets.length > 0) {
        setDocument(result.assets[0]);
        setLastStatus('Dokumen berhasil dipilih dari perangkat.');
        await triggerSuccessHaptic();
      } else {
        setLastStatus('Pemilihan dokumen dibatalkan.');
      }
    } catch (error: unknown) {
      Alert.alert(
        'Gagal memilih dokumen',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat membuka pemilih file.',
      );
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Dokumen Pertanian</Text>
      <Text style={styles.muted}>
        Pilih catatan budidaya, hasil uji tanah, atau bukti transfer dari perangkatmu.
      </Text>

      <View style={styles.panel}>
        <Pressable onPress={() => void pickDocument()} style={[styles.primaryButton, { marginTop: 0 }]}>
          <Text style={styles.primaryButtonText}>📄 Pilih Dokumen</Text>
        </Pressable>
        <Text style={[styles.muted, { marginTop: 10 }]}>{lastStatus}</Text>
      </View>

      {document ? (
        <View style={styles.panel}>
          <View style={styles.row}>
            <Text style={d.resultHeading}>Dokumen Terpilih</Text>
            <View style={styles.badgePill}>
              <Text style={styles.badgePillText}>✓ Siap</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <Text style={d.label}>Nama File</Text>
          <Text style={d.value}>{document.name}</Text>
          <Text style={d.label}>Ukuran</Text>
          <Text style={d.value}>{formatFileSize(document.size)}</Text>
          <Text style={d.label}>Jenis Dokumen</Text>
          <Text style={d.value}>{describeDocumentType(document.mimeType)}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const d = StyleSheet.create({
  resultHeading: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  label: { color: COLORS.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 10 },
  value: { color: COLORS.greenDark, fontSize: 14, fontWeight: '800', marginTop: 2 },
});
