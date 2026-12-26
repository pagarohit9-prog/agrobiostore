# AgrobioStore — Demo Modul 1–5 Terintegrasi (Expo SDK 58)

Prototipe aplikasi toko digital kebutuhan pertanian biosistem menggunakan React Native, TypeScript, Expo Router, Expo SecureStore, Expo Device Access, dan Supabase.

## Kompatibilitas
- Expo SDK 58
- React 19.3.0
- React Native 0.88.1
- Expo Router ~58.0.30
- Node.js >= 22.13.0
- Expo SecureStore ~58.0.3
- Expo Location ~58.0.24, Document Picker ~58.0.5, Camera ~58.0.14
- Expo Haptics ~58.0.8 dan FileSystem ~58.0.16
- Supabase JavaScript Client v2
- react-native-url-polyfill ~2.0.0

## Fitur aplikasi

### Modul 1–2
- Katalog produk pertanian.
- Pencarian produk dan filter kategori.
- Detail produk melalui dynamic route.
- Keranjang dengan tambah, hapus, dan ubah jumlah barang.
- Checkout pesanan.

### Modul 3
- Info Cuaca Pertanian dari Open-Meteo Forecast API.
- Interface `OpenMeteoResponse` dan `WeatherInfo`.
- Custom async function, `fetch()`, `async/await`, Promise, `.then()`, `resolve()`, dan `reject()`.
- Loading indicator, error handling, dan tombol refresh.

### Modul 4
- Penyimpanan sesi Supabase menggunakan Expo SecureStore pada Android/iOS.
- Demo Secure Vault: simpan, baca, dan hapus token dummy.
- Supabase singleton client dengan konfigurasi dari `.env`.
- Registrasi, login, metadata `callsign`, dan logout melalui Supabase Auth.
- `AuthContext` global, pemulihan sesi saat aplikasi dibuka, dan `onAuthStateChange`.
- Route guard: pengguna yang belum login diarahkan ke halaman login.
- Cloud PostgreSQL untuk data pesanan (`orders`) dan agenda perawatan pertanian (`missions`).
- CRUD SELECT, INSERT, UPDATE, DELETE, pull-to-refresh, loading/error state, dan optimistic UI.
- Row Level Security (RLS) agar setiap akun hanya dapat mengakses data miliknya.

### Modul 5 — Device Access yang menyatu dengan alur aplikasi
- Location/GPS berada di formulir **Misi Perawatan Pertanian** untuk mencatat lokasi kegiatan/lahan.
- Camera berada di formulir yang sama untuk mengambil foto kondisi tanaman. Pengguna dapat mengganti kamera depan/belakang.
- Document Picker digunakan untuk melampirkan dokumen pendukung kegiatan pertanian. Jika pemilih dokumen dibatalkan, pilihan sebelumnya tidak berubah.
- Foto dan dokumen diunggah ke bucket Supabase Storage privat `mission-evidence`; lokasi dan metadata lampiran disimpan pada row `missions`.
- Expo Haptics memberi respons getaran ringan/berhasil saat pengguna melakukan tindakan.
- Tidak ada menu atau kartu baru bernama “Modul 5” pada halaman utama. Ketiga akses perangkat menjadi bagian dari formulir misi yang sudah ada.

### Modul 6 — Push Notification
- Notifikasi lokal terjadwal dengan `expo-notifications`, termasuk penyimpanan `notificationId` dan pembatalan notifikasi tertentu.
- Notification handler menampilkan banner dan suara saat aplikasi sedang foreground.
- Pendaftaran Expo Push Token dengan validasi perangkat fisik, permintaan izin, dan Android Notification Channel.
- Listener notifikasi untuk foreground, interaksi ketukan dari background, dan cold-start; payload `screen` diarahkan ke route internal yang diizinkan.
- Halaman demo terintegrasi dapat dibuka melalui tombol **Demo Push Notification** pada beranda.

## Setup di Windows (VS Code + Expo Go)

1. Ekstrak ZIP ke folder baru dan buka folder yang langsung berisi `package.json`.
2. Pastikan Node.js minimal v22.13.0: `node -v`.
3. Jalankan `npm install`.
4. Jalankan `npx expo install expo-secure-store expo-location expo-document-picker expo-camera expo-haptics expo-file-system expo-notifications expo-device expo-constants expo-clipboard` untuk memastikan versi native module sesuai SDK 58. `react-native-url-polyfill` sudah tercantum sebagai dependency.
5. Salin `.env.example` menjadi `.env`.
6. Isi URL dan anon/publishable key dari project Supabase milik Anda. Jangan gunakan `service_role` key.
7. Buka Supabase Dashboard → SQL Editor → New query. Salin seluruh isi `supabase/schema.sql`, lalu klik Run.
8. Jalankan `npx expo-doctor`.
9. Untuk push jarak jauh, buat/tautkan project EAS dan ganti `ISI_EAS_PROJECT_ID_ANDA` pada `app.json` dengan EAS projectId yang benar.
10. Konfigurasikan kredensial Firebase Cloud Messaging (FCM HTTP v1) pada EAS untuk Android; untuk iOS, konfigurasikan APNs. Ikuti dokumentasi Expo Push Notifications.
11. Jalankan `npx tsc --noEmit`.
12. Jalankan `npx expo start --go -c`, lalu pindai QR dengan Expo Go yang kompatibel dengan SDK 58.

Jika nilai `.env` diubah saat Metro berjalan, hentikan server dan jalankan ulang dengan `npx expo start --go -c`.

## Konfigurasi Supabase

1. Buat project Supabase.
2. Ambil Project URL dan anon/publishable key dari menu Connect atau Project Settings → API.
3. Masukkan keduanya ke `.env`.
4. Pada Supabase Dashboard, buka Authentication → Providers → Email.
5. Untuk demo lab yang membutuhkan login langsung setelah registrasi, nonaktifkan Confirm email. Untuk aplikasi produksi, verifikasi email sebaiknya tetap diaktifkan.
6. Jalankan `supabase/schema.sql` melalui SQL Editor. Script versi ini menambahkan kolom dokumentasi pada `missions`, bucket privat `mission-evidence`, serta policy Storage berbasis user_id. Pastikan tabel `orders` dan `missions` muncul serta RLS aktif. Jika database Modul 4 sudah terpasang, jalankan ulang script yang diperbarui agar kolom dan bucket Modul 5 ditambahkan.
7. Jangan pernah menaruh `service_role` key dalam aplikasi mobile. Keamanan data harus bergantung pada RLS dan session JWT pengguna.

## Alur demo Modul 4

1. Buka aplikasi dalam keadaan logout. Route guard harus mengarahkan pengguna ke halaman login.
2. Buka mode daftar, isi nama panggilan/callsign, email, dan kata sandi minimal 6 karakter.
3. Login dengan akun tersebut. Periksa akun baru di Supabase → Authentication → Users.
4. Masuk ke halaman utama. Tunjukkan bahwa nama akun aktif tampil.
5. Buka **Demo Secure Storage**. Tekan Simpan Token → Muat Token → Hapus Token.
6. Kembali ke halaman utama. Tekan **Periksa koneksi** pada bagian Pesanan Saya · Cloud.
7. Tambahkan agenda pada bagian **Misi Perawatan Pertanian**. Tunjukkan INSERT, SELECT, UPDATE (tandai selesai/pending), DELETE, dan pull-to-refresh.
8. Tambahkan produk ke keranjang dan lakukan checkout. Pesanan disimpan ke tabel `orders`.
9. Tutup dan buka kembali aplikasi. Sesi seharusnya tetap aktif karena disimpan melalui SecureStore.
10. Logout. Aplikasi harus kembali ke halaman login.
11. Daftarkan akun kedua. Pastikan akun kedua tidak dapat melihat pesanan atau misi milik akun pertama. Ini membuktikan isolasi RLS.

## Alur demo Modul 5 (tanpa menu baru)

1. Login dan buka halaman utama AgrobioStore. Bagian **Misi Perawatan Pertanian** tetap menjadi tempat pengguna mencatat kegiatan.
2. Isi agenda, misalnya “Memeriksa kondisi tanaman cabai”.
3. Tekan **Tandai lokasi**. Aplikasi meminta foreground location permission, mengambil koordinat, lalu mencoba menampilkan alamat hasil reverse geocoding.
4. Tekan **Foto tanaman**. Setelah izin kamera diberikan, CameraView tampil di dalam formulir misi. Gunakan **Ganti kamera** untuk berpindah antara kamera belakang dan depan, lalu **Ambil foto**.
5. Tekan **Lampirkan dokumen** untuk memilih dokumen pendukung. Jika pengguna menekan Cancel, lampiran yang sudah dipilih tidak dihapus.
6. Tekan **Tambahkan misi**. Foto dan dokumen diunggah ke Storage privat; lokasi dan metadata file disimpan bersama agenda. Respons Haptics dipanggil ketika proses berhasil.
7. Agenda yang tersimpan menampilkan lokasi, pratinjau foto, dan tautan untuk membuka dokumen. Semua data tetap dibatasi oleh RLS dan policy Storage milik akun yang login.

## Catatan perubahan database

Jika database Modul 4 sudah pernah dibuat, jalankan kembali file `supabase/schema.sql` versi terbaru melalui Supabase SQL Editor. Kolom tambahan menggunakan `ADD COLUMN IF NOT EXISTS`, sehingga data misi lama tidak perlu dihapus. Bucket `mission-evidence` bersifat privat dan membatasi akses berdasarkan folder pertama yang berisi `auth.uid()`.

## Struktur utama

```text
src/
  app/
    _layout.tsx
    (auth)/
      _layout.tsx
      login.tsx
    (app)/
      _layout.tsx
      index.tsx
      cart.tsx
      checkout/index.tsx
      products/[id].tsx
      weather.tsx
      secure-vault.tsx
  components/
  constants/
  context/
    AuthContext.tsx
    CartContext.tsx
  lib/
    supabase.ts
  services/
    notificationService.ts
    missionService.ts
    orderService.ts
    weatherService.ts
  types/
    mission.ts
    order.ts
    product.ts
    weather.ts
supabase/
  schema.sql
.env.example
package.json
```

## Alur demo Modul 6

1. Login ke AgrobioStore dan buka **Demo Push Notification** dari halaman utama.
2. Tekan **Jadwalkan notifikasi 5 detik**. Tunjukkan bahwa notifikasi lokal muncul; ID jadwal ditampilkan pada layar.
3. Jadwalkan notifikasi lagi, lalu tekan **Batalkan notifikasi terjadwal** sebelum lima detik berlalu. Pastikan notifikasi yang dibatalkan tidak muncul.
4. Tekan **Daftarkan perangkat & ambil token** pada HP fisik. Izinkan notifikasi ketika diminta; tunjukkan Expo Push Token yang diperoleh.
5. Salin token dan buka `https://expo.dev/notifications` dari browser komputer. Isi token, judul, isi, dan payload JSON yang disediakan di layar, lalu kirim.
6. Uji payload dengan `screen: "/weather"`. Ketika notifikasi diketuk, AgrobioStore membuka halaman Info Cuaca Pertanian. Uji saat aplikasi foreground, background, dan ditutup (cold-start).
7. Jelaskan bahwa notifikasi lokal dijadwalkan perangkat, sedangkan push jarak jauh dikirim melalui Expo Push Service dan membutuhkan token serta konfigurasi kredensial platform.

**Catatan konfigurasi push jarak jauh:** Expo Go dan kredensial push memiliki batasan sesuai versi SDK/platform. Jika token atau pengiriman gagal, periksa EAS projectId, FCM HTTP v1/APNs credentials, izin perangkat, dan gunakan development build bila diwajibkan dokumentasi SDK yang dipakai.

## Catatan
- `.env` tidak disertakan dalam ZIP karena berisi konfigurasi project milik pengguna.
- Data produk dan stok katalog masih berupa data simulasi lokal. Data pesanan, agenda, lokasi, dan metadata bukti kegiatan disimpan di Supabase; foto dan dokumen disimpan di Storage privat.
- Pembayaran tidak diproses secara nyata.
- SecureStore menyimpan sesi pada perangkat Android/iOS. Fallback web hanya bersifat memori dan tidak persisten.
- Koneksi Supabase, SQL, RLS, serta alur registrasi perlu dikonfigurasi dan diuji menggunakan project Supabase milik pengguna.
