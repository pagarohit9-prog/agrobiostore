import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS } from '@/constants/styles';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [callsign, setCallsign] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleAuth = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (!supabase || !isSupabaseConfigured) {
      setErrorMessage('Layanan AgrobioStore sedang tidak dapat terhubung. Periksa koneksi internet lalu coba lagi.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanCallsign = callsign.trim();

    if (!cleanEmail || !password) {
      setErrorMessage('Email dan kata sandi wajib diisi.');
      return;
    }
    if (isRegistering && cleanCallsign.length < 2) {
      setErrorMessage('Nama minimal 2 karakter.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal 6 karakter.');
      return;
    }

    setLoading(true);
    try {
      if (isRegistering) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { callsign: cleanCallsign } },
        });
        if (error) throw error;

        if (data.session) {
          setSuccessMessage('Akun berhasil dibuat. Selamat datang di AgrobioStore!');
        } else {
          setSuccessMessage('Akun berhasil dibuat. Silakan cek email untuk verifikasi, lalu masuk.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
      }
    } catch (requestError: unknown) {
      const raw = requestError instanceof Error ? requestError.message : 'Autentikasi gagal. Periksa kembali data akunmu.';
      const friendly = raw.toLowerCase().includes('invalid login credentials')
        ? 'Email atau kata sandi tidak sesuai.'
        : raw.toLowerCase().includes('already registered')
          ? 'Email ini sudah terdaftar. Silakan masuk.'
          : raw;
      setErrorMessage(friendly);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: COLORS.text,
    marginTop: 7,
    marginBottom: 14,
    fontSize: 14,
  } as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: COLORS.greenDark, borderRadius: 24, padding: 23, marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: COLORS.green, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 18 }}>🌿</Text>
            </View>
            <Text style={{ color: '#BFE4CA', fontSize: 12, fontWeight: '800', letterSpacing: 1.2 }}>AGROBIOSTORE</Text>
          </View>
          <Text style={{ color: COLORS.white, fontSize: 27, fontWeight: '900', marginTop: 14 }}>
            {isRegistering ? 'Buat akun AgrobioStore' : 'Selamat datang kembali'}
          </Text>
          <Text style={{ color: '#E1F0E5', fontSize: 13, lineHeight: 20, marginTop: 8 }}>
            {isRegistering
              ? 'Daftar untuk mulai berbelanja kebutuhan lahan dan memantau pesananmu.'
              : 'Masuk untuk membuka katalog, info cuaca, fitur lahan, dan notifikasi.'}
          </Text>
        </View>

        <View style={{ backgroundColor: COLORS.white, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, padding: 18 }}>
          {isRegistering ? (
            <>
              <Text style={{ color: COLORS.text, fontWeight: '700' }}>Nama lengkap</Text>
              <TextInput
                value={callsign}
                onChangeText={setCallsign}
                placeholder="Contoh: Budi Santoso"
                autoCapitalize="words"
                style={inputStyle}
              />
            </>
          ) : null}

          <Text style={{ color: COLORS.text, fontWeight: '700' }}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="nama@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            style={inputStyle}
          />

          <Text style={{ color: COLORS.text, fontWeight: '700' }}>Kata sandi</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Minimal 6 karakter"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType={isRegistering ? 'newPassword' : 'password'}
            style={inputStyle}
          />

          {errorMessage ? (
            <View style={{ backgroundColor: COLORS.redLight, borderRadius: 10, padding: 11, marginBottom: 12 }}>
              <Text style={{ color: COLORS.red, fontSize: 12, lineHeight: 18 }}>{errorMessage}</Text>
            </View>
          ) : null}
          {successMessage ? (
            <View style={{ backgroundColor: COLORS.greenLight, borderRadius: 10, padding: 11, marginBottom: 12 }}>
              <Text style={{ color: COLORS.greenDark, fontSize: 12, lineHeight: 18 }}>{successMessage}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleAuth()}
            disabled={loading}
            style={{
              backgroundColor: loading ? '#86A894' : COLORS.green,
              borderRadius: 12,
              paddingVertical: 14,
              alignItems: 'center',
              marginTop: 3,
            }}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={{ color: COLORS.white, fontWeight: '800', fontSize: 14 }}>
                {isRegistering ? 'Daftar Sekarang' : 'Masuk ke AgrobioStore'}
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              setIsRegistering(value => !value);
              setErrorMessage('');
              setSuccessMessage('');
            }}
            disabled={loading}
            style={{ paddingVertical: 14, alignItems: 'center' }}
          >
            <Text style={{ color: COLORS.greenDark, fontWeight: '700', fontSize: 13 }}>
              {isRegistering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar di sini'}
            </Text>
          </Pressable>
        </View>

        <Text style={{ color: COLORS.muted, textAlign: 'center', fontSize: 11, lineHeight: 17, marginTop: 16 }}>
          Datamu tersimpan aman di akun AgrobioStore.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
