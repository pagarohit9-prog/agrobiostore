# AgrobioStore — Demo Modul 1–6 + Auth/Role & Build (Pemrograman Mobile)

Aplikasi toko digital penyedia kebutuhan pertanian biosistem (*Benih, Pupuk, Alat, Biosistem*) berbasis **Expo SDK 58 + Expo Router + TypeScript**.

Repositori GitHub: [github.com/pagarohit9-prog/agrobiostore](https://github.com/pagarohit9-prog/agrobiostore)

## Kesesuaian dengan UAP MOBILE

| Kriteria UAP | Implementasi |
| --- | --- |
| Modul 1 — Custom function & loops, Type & Array of Object, inline & external styles | `src/services/weatherService.ts` (`describeWeather`, loop pada `summarizeOrders`), `src/types/*.ts`, `src/constants/products.ts` (`Product[]`), `src/constants/styles.ts` + inline style per layar |
| Modul 2 — `useState`, `useEffect`, `push()`, `back()`, fungsi Expo Router lain, `_layout.tsx`, `<Stack.Screen>` | State & effect di seluruh layar; `router.push('/cart')`, `router.back()`, `router.replace('/')`, `useLocalSearchParams` (`products/[id].tsx`), `Redirect` (`(auth)/index.tsx`), layout `src/app/_layout.tsx`, `src/app/(app)/_layout.tsx`, `src/app/(auth)/_layout.tsx` dengan `<Stack.Screen>` |
| Modul 3 — `fetch` endpoint eksternal ke Object ber-Interface, async custom & pre-built, `.then()`, `.resolve()`, `.reject()` | `weather.tsx` + `weatherService.ts`: `fetch` Open-Meteo → `WeatherInfo` (interface), `getWeatherFromApi()` custom async, `getWeatherWithPromise()` memakai `new Promise` + `.then()/resolve()/reject()` |
| Modul 4 — Local storage (AsyncStorage/MMKV) atau cloud (Supabase), persisten setelah restart | Keranjang, sesi preview, pesanan & misi di `AsyncStorage` (tetap ada setelah aplikasi ditutup) + Supabase cloud (RLS) + `expo-secure-store` untuk sesi login |
| Modul 5 — ≥1 Expo device package + package lain + PDF 5–10 halaman | `expo-location`, `expo-camera`, `expo-document-picker` + `expo-haptics`, `expo-network`; dokumentasi `docs/DOKUMENTASI_ALUR_LOGIKA_MODUL5.pdf` |
| Modul 6 — Notifikasi push (Expo Notifications / FCM) | `expo-notifications`: notifikasi lokal instan, terjadwal, alarm harian, `ExponentPushToken`, log foreground/tap/cold-start, routing layar di `src/app/_layout.tsx` |
| Auth & Role — Sebelum/sesudah login + RBAC Admin vs User | `<Stack.Protected>` pada `(auth)` & `(app)`; RBAC lihat bagian di bawah |
| Build — EAS profil `preview`, app naming, custom icon | `eas.json` profil `preview` → APK, `app.json` nama **AgrobioStore** + ikon kustom di `assets/images/` |

## Role-Based Access Control (RBAC)

Dua peran tersedia: **Admin** dan **Petani (User)**.

| Peran | Kemampuan |
| --- | --- |
| **Petani (User)** | Katalog, keranjang, checkout, melihat & membatalkan pesanan sendiri, mengelola misi perawatan sendiri. Tidak melihat tombol Panel Admin dan tidak dapat membuka rute `/admin`. |
| **Admin** | Semua fitur dasar + **Panel Admin** (`/admin`) untuk melihat seluruh pesanan semua akun, ringkasan omzet/status, serta memproses, menyelesaikan, atau membatalkan pesanan. |

Implementasi:
- `src/types/auth.ts` — tipe `UserRole`, label & deskripsi peran.
- `src/context/AuthContext.tsx` — role cloud dibaca dari `app_metadata.role` Supabase (server-side, tidak bisa dinaikkan sendiri oleh pengguna) atau dari pilihan peran Mode Preview Lokal yang disimpan di `AsyncStorage`.
- `src/app/(app)/_layout.tsx` — `<Stack.Protected guard={isAdmin}>` melindungi rute `admin`.
- `src/app/(app)/admin.tsx` — Panel Admin dengan guard tambahan (`Redirect` ke `/` bila bukan admin) serta aksi status pesanan.
- `src/services/orderService.ts` — `getAllOrdersForAdmin`, `updateOrderStatusAsAdmin`, `summarizeOrders`.
- `supabase/schema.sql` — policy RLS `Admins can read/update all orders` memeriksa `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'`.

### Mencoba RBAC secara lokal (tanpa `.env`)

1. Pada layar login pilih **Masuk Preview sebagai Admin** → buka **Panel Admin** dari beranda → lihat pesanan masuk dan ubah statusnya.
2. Keluar, lalu pilih **Masuk Preview sebagai Petani (User)** → tombol Panel Admin tidak muncul, membuat pesanan dari keranjang, dan cek data tetap tersimpan setelah aplikasi ditutup/dibuka kembali.
3. Di mode preview, pesanan & misi semua akun disimpan di `AsyncStorage` sehingga Admin lokal dapat melihat pesanan yang dibuat akun Petani lokal.

### Mengatur Admin pada Supabase (cloud)

1. Daftar akun biasa melalui aplikasi (peran awal selalu `user`).
2. Jalankan di Supabase **SQL Editor** (ganti email):
   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'admin@agrobiostore.id';
   ```
3. Akun tersebut harus **Keluar lalu Masuk kembali** agar JWT memuat `app_metadata.role = 'admin'`.

## Ringkasan Fitur Per Modul

- **Modul 1 (Sintaks & UI Dasar)**: Katalog produk (`src/constants/products.ts`), TypeScript interfaces (`src/types/`), dan external styling (`src/constants/styles.ts`).
- **Modul 2 (State, Hooks & Navigasi)**: `AuthContext`, `CartContext`, `NotificationContext`, pencarian/filter produk, serta Expo Router (`(auth)`, `(app)`, dynamic route `products/[id].tsx`, `cart.tsx`, `checkout/index.tsx`).
- **Modul 3 (Async & API Call)**: Info Cuaca Pertanian (`src/app/(app)/weather.tsx` + `src/services/weatherService.ts`) menggunakan Open-Meteo API dengan `Promise` (`resolve`, `reject`, `.then`, `async/await`).
- **Modul 4 (Database, Auth & RLS)**: Supabase Auth + `expo-secure-store` (`src/lib/supabase.ts`, `secure-vault.tsx`), Route Guard (`<Stack.Protected>`), serta CRUD & RLS (`orders`, `missions`, `katalog-database.tsx`). Tanpa `.env`, modul `src/lib/localDatabase.ts` menjadi fallback permanen berbasis `AsyncStorage`.
- **Modul 5 (Native Device Access)**:
  - `expo-location` (`src/app/(app)/device-location.tsx`) — GPS lokasi lahan & pengisian alamat checkout otomatis.
  - `expo-camera` (`src/app/(app)/device-camera.tsx`) — Kamera dokumentasi tanaman dengan toggle depan/belakang & ambil foto.
  - `expo-document-picker` (`src/app/(app)/device-document.tsx`) — Pemilih file dokumen & bukti pembayaran.
  - Library tambahan: `expo-haptics` & `expo-network` (`src/services/deviceFeedbackService.ts`, `src/app/(app)/device-hub.tsx`).
  - Dokumentasi: `docs/DOKUMENTASI_ALUR_LOGIKA_MODUL5.pdf`.
- **Modul 6 (Push Notification)**:
  - Notifikasi lokal instan, tertunda, alarm harian (`DAILY`), dan pembatalan ID spesifik (`cancelScheduledNotificationAsync`) di `src/services/notificationService.ts` & `src/app/(app)/notifications.tsx`.
  - Pendaftaran `ExponentPushToken` dengan validasi perangkat fisik (`Device.isDevice`), Android Notification Channel (`AndroidImportance.MAX`), izin notifikasi, dan salin clipboard (`expo-clipboard`).
  - Penerima notifikasi & perutean dalam aplikasi (`routeToMissionScreen`) pada `src/app/_layout.tsx` untuk kondisi *Foreground*, *Background*, dan *Cold-Start*.

## Identitas & Ikon Aplikasi

- Nama aplikasi: **AgrobioStore** (`app.json` → `expo.name`).
- Ikon peluncur kustom (bukan ikon bawaan Expo): `assets/images/icon.png`, adaptive icon Android (`android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`), `splash-icon.png`, `favicon.png`, dan ikon notifikasi `notification-icon.png` — semuanya bertema benih/tunas hijau AgrobioStore.
- Package Android: `com.agrobiostore.demo`, bundle iOS: `com.agrobiostore.demo`.

## Cara Menjalankan

1. Instal dependensi:
   ```powershell
   npm.cmd install
   ```
2. *(Opsional)* Salin `.env.example` menjadi `.env` dan isi URL + Anon Key Supabase untuk mengaktifkan login & database cloud. Jika belum ada `.env`, gunakan tombol **Mode Preview Lokal** pada layar login (pilih peran Petani atau Admin) — data tetap tersimpan permanen di perangkat melalui `AsyncStorage`. Jalankan juga `supabase/schema.sql` di SQL Editor.
3. Hubungkan EAS `projectId` agar `ExponentPushToken` aktif:
   ```powershell
   npx.cmd eas-cli init
   ```
4. Jalankan Expo Go:
   ```powershell
   npx.cmd expo start --go -c
   ```
5. Uji Remote Push melalui `https://expo.dev/notifications` dengan menyalin token dari `/notifications` dan mengirim Data JSON misalnya:
   ```json
   {"screen": "/weather", "topic": "Prakiraan Cuaca Lahan"}
   ```

> **Catatan Modul 6:** Pada Expo Go Android SDK 53+, notifikasi push jarak jauh (remote/FCM) dibatasi oleh Expo Go. Untuk demo remote push penuh gunakan **development build / APK** hasil EAS, sedangkan notifikasi lokal tetap dapat diuji di Expo Go.

## Build APK dengan EAS (Profil `preview`)

`eas.json` sudah menyediakan profil `preview` dengan `distribution: "internal"` dan `android.buildType: "apk"` (bukan AAB) sehingga langsung menghasilkan APK yang bisa dipindai QR code-nya.

```powershell
npm.cmd install -g eas-cli
eas.cmd login
eas.cmd init
eas.cmd build -p android --profile preview
```

- `eas init` akan otomatis mengisi `extra.eas.projectId` di `app.json` (diperlukan juga untuk `ExponentPushToken`).
- Setelah build selesai, unduh/scan QR APK dari dashboard Expo atau terminal, lalu instal di perangkat Android fisik.
- Untuk production: `eas build -p android --profile production` (output AAB).

## Dokumen Presentasi UAP

- `docs/PRESENTASI_UAP_AGROBIOSTORE.pptx` — slide presentasi 12 halaman (16:9) berisi ringkasan Modul 1–6, autentikasi & RBAC, alur live demo, kualitas kode, build EAS, serta screenshot asli aplikasi.
- **Speaker Notes (Catatan Pembicara)** sudah tertanam di setiap slide PPTX: buka **View → Notes Page** di PowerPoint atau aktifkan **Slide Show → Presenter View** saat presentasi untuk melihat panduan bicara (tujuan slide, kalimat kunci, poin, transisi, dan estimasi waktu).
- `docs/NASKAH_PRESENTASI_UAP.pdf` — panduan bicara 12 slide siap cetak/HP (6 halaman).
- `docs/NASKAH_PRESENTASI_UAP.md` — versi teks Markdown dari naskah presenter.
- `docs/PRESENTASI_UAP_AGROBIOSTORE.pdf` — versi PDF untuk pratinjau cepat.
- `docs/VIDEO_SHOWCASE_AGROBIOSTORE.mp4` — video promosi 51 detik (1920×1080, 30 fps, H.264 + AAC) siap diunggah ke YouTube: ikon kustom baru, gaya iklan aplikasi tanpa label modul, menyoroti belanja mudah, cuaca real-time, akun & data aman, fitur lapangan (GPS/kamera/dokumen), notifikasi pintar, serta Panel Admin (Petani belanja, Admin kelola) dengan CTA **Unduh AgrobioStore · Link di deskripsi**.
- `docs/POSTER_SHOWCASE_AGROBIOSTORE.png` — poster/thumbnail video showcase.
- Sebelum presentasi, ganti nama anggota pada slide 1, dan tempelkan QR APK hasil `eas build -p android --profile preview` pada kotak **QR UNDUHAN APK** di slide 11.

## Pemeriksaan Kualitas

```powershell
npx.cmd tsc --noEmit
npx.cmd expo config --type public
```
