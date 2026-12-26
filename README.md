# AgrobioStore — Toko Digital Kebutuhan Pertanian Biosistem

Aplikasi mobile **AgrobioStore** membantu petani berbelanja kebutuhan lahan (benih, pupuk, alat, biosistem), memantau cuaca, mendokumentasikan lahan, mengelola agenda perawatan, serta menerima notifikasi promo dan pengingat — semuanya dalam satu aplikasi.

Repositori GitHub: [github.com/pagarohit9-prog/agrobiostore](https://github.com/pagarohit9-prog/agrobiostore)

## Fitur Utama

- **Belanja mudah** — katalog 8 produk dalam 4 kategori, pencarian, filter kategori, keranjang, checkout, dan riwayat pesanan.
- **Cuaca lahan** — prakiraan suhu, kelembapan, angin, curah hujan, dan peluang hujan real-time dari Open-Meteo.
- **Akun & data aman** — login/daftar Supabase Auth, sesi tersimpan di SecureStore (Android/iOS), data pesanan & agenda tersimpan di PostgreSQL dengan RLS. Di web, sesi disimpan di AsyncStorage agar tetap masuk setelah reload.
- **Fitur lapangan** — GPS lokasi lahan untuk alamat checkout, kamera dokumentasi tanaman, pemilih dokumen pertanian, diagnostik jaringan, dan umpan balik getar.
- **Notifikasi pintar** — inbox real-time dari Supabase, pengingat harian, notifikasi lokal perangkat, serta push jarak jauh lewat Expo Push Service.
- **Dashboard Admin** — ringkasan toko (pesanan, omzet, status), kelola pesanan (Proses → Selesai / Batalkan), filter status, dan **form kirim notifikasi** ke pengguna.
- **Notifikasi dari Supabase** — Admin dapat mengirim notifikasi dari aplikasi **atau langsung menambahkan baris di tabel `public.notifications`** lewat Supabase Table Editor / SQL Editor. Aplikasi menerima notifikasi secara real-time dan trigger database mengirim push ke perangkat yang terdaftar.

## Teknologi

- **React Native + Expo SDK 58 + Expo Router + TypeScript strict**
- **Supabase** — Auth, PostgreSQL, Row Level Security, Realtime
- **Expo modules** — `expo-secure-store`, `expo-location`, `expo-camera`, `expo-document-picker`, `expo-notifications`, `expo-haptics`, `expo-network`, `expo-clipboard`
- **Open-Meteo API** untuk data cuaca
- **EAS Build** profil `preview` (APK)

## Persiapan Supabase (wajib untuk mode cloud)

1. Buat file `.env` di root proyek (salin dari `.env.example`):
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=ANON_OR_PUBLISHABLE_KEY
   ```
2. Jalankan `supabase/schema.sql` di **Supabase Dashboard → SQL Editor** (jika proyek baru).
3. Jalankan **`supabase/final_update.sql`** di SQL Editor. Script ini:
   - mengubah metode pembayaran menjadi `Transfer bank` / `Bayar di Tempat (COD)`;
   - membuat tabel `public.notifications` + RLS + publikasi Realtime;
   - membuat tabel `public.push_tokens` + fungsi `register_push_token`;
   - membuat trigger `trg_dispatch_push_on_notification` (pg_net → Expo Push API);
   - memastikan policy admin untuk `orders` tetap aktif.
4. Daftar akun biasa melalui aplikasi, lalu jadikan Admin lewat SQL Editor:
   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'email-admin-anda@gmail.com';
   ```
   Akun Admin harus **Keluar lalu Masuk kembali** agar peran Admin aktif.

### Mengirim Notifikasi

**A. Dari aplikasi (Admin):** buka **Dashboard Admin → Kirim Notifikasi**, isi judul, pesan, penerima (`Semua Pengguna` / `Petani` / `Admin`), dan layar tujuan (`Beranda`, `Cuaca`, `Perangkat & Lahan`, `Notifikasi`), lalu tekan **Kirim Notifikasi**.

**B. Langsung dari Supabase (Table Editor atau SQL Editor):**

```sql
insert into public.notifications (title, body, target_screen, audience)
values (
  'Promo Benih Unggul 🌾',
  'Diskon 20% untuk Benih Padi Unggul hari ini saja!',
  '/',
  'all'
);
```

- `target_screen`: `/` (Beranda), `/weather` (Cuaca), `/device-hub` (Perangkat & Lahan), `/cart` (Keranjang), `/notifications`.
- `audience`: `all` (semua pengguna), `user` (akun petani), `admin`.
- Notifikasi yang masuk akan muncul di **Inbox** aplikasi secara real-time (Supabase Realtime) dan memicu notifikasi lokal perangkat. Jika perangkat sudah mendaftarkan token push (butuh `extra.eas.projectId` dari `eas init`), trigger database juga mengirim push jarak jauh lewat Expo Push Service.
- Di Expo Go Android SDK 53+, remote push dibatasi; gunakan development build/APK untuk push jarak jauh penuh, sedangkan notifikasi dalam aplikasi tetap berjalan.

## Menjalankan Aplikasi

```powershell
npm.cmd install
npx.cmd expo start --web -c     # pratinjau web
npx.cmd expo start --go -c      # Expo Go di perangkat Android/iOS
```

- Aplikasi web berjalan di `http://localhost:8081` (diarahkan otomatis ke `/login`).
- Pastikan `.env` sudah terisi sebelum menjalankan ulang Expo.

## Build APK dengan EAS (Profil `preview`)

`eas.json` menyediakan profil `preview` (`distribution: "internal"`, `android.buildType: "apk"`) sehingga menghasilkan APK yang bisa dipindai QR code-nya.

```powershell
npm.cmd install -g eas-cli
eas.cmd login
eas.cmd init
eas.cmd build -p android --profile preview
```

`eas init` akan mengisi `extra.eas.projectId` di `app.json` (diperlukan untuk `ExponentPushToken`).

## Struktur Proyek

```text
src/
├─ app/
│  ├─ (auth)/            login & redirect
│  ├─ (app)/             beranda, katalog, keranjang, checkout, cuaca,
│  │                     perangkat & lahan, notifikasi, dashboard admin
│  ├─ _layout.tsx        provider + routing notifikasi
├─ context/              AuthContext, CartContext, NotificationContext
├─ services/             order, mission, weather, notification, notificationCenter, deviceFeedback
├─ lib/                  supabase client, penyimpanan lokal (fallback)
├─ constants/            data produk, tema & style
└─ types/                interface TypeScript
supabase/
├─ schema.sql            skema awal (orders, missions, RLS)
└─ final_update.sql      migrasi final: payment, notifications, push tokens, trigger push
```

## Dokumen & Media

- `docs/DOKUMENTASI_ALUR_LOGIKA_MODUL5.pdf` — dokumentasi alur logika 8 halaman.
- `docs/PRESENTASI_UAP_AGROBIOSTORE.pptx` / `.pdf` — slide presentasi + speaker notes.
- `docs/NASKAH_PRESENTASI_UAP.pdf` / `.md` — naskah presenter.
- `docs/VIDEO_SHOWCASE_AGROBIOSTORE.mp4` — video promosi 51 detik (1920×1080) siap YouTube.
- `docs/POSTER_SHOWCASE_AGROBIOSTORE.png` — poster/thumbnail video.

> Catatan: screenshot pada PPT/video berasal dari versi tampilan sebelumnya; perbarui bila ingin menampilkan UI final.

## Pemeriksaan Kualitas

```powershell
npx.cmd tsc --noEmit
npx.cmd expo config --type public
```

## Pemetaan UAP MOBILE

| Kriteria | Implementasi |
| --- | --- |
| Modul 1 — fungsi & loop, Type/Array of Object, inline & external style | `weatherService.ts` (`describeWeather`), `orderService.ts` (`summarizeOrders`), types & `PRODUCTS`, `styles.ts` + inline style |
| Modul 2 — state, hooks, Expo Router | `useState`/`useEffect` di semua layar, `router.push/back/replace`, `_layout.tsx` + `<Stack.Screen>`, `Stack.Protected`, `useLocalSearchParams` |
| Modul 3 — fetch API eksternal + Promise | `weather.tsx` + `weatherService.ts`: Open-Meteo → `WeatherInfo`, `getWeatherFromApi()`, `getWeatherWithPromise()` dengan `.then()/resolve()/reject()` |
| Modul 4 — penyimpanan & autentikasi | Supabase Auth + RLS + PostgreSQL, SecureStore, AsyncStorage untuk keranjang & sesi web |
| Modul 5 — Expo device packages | `expo-location`, `expo-camera`, `expo-document-picker`, `expo-haptics`, `expo-network`, PDF 8 halaman |
| Modul 6 — push notification | `expo-notifications`, channel Android, alarm harian, inbox realtime Supabase, trigger push pg_net → Expo Push API, deep link routing |
| Auth & Role | `(auth)` vs `(app)` dengan `Stack.Protected`; Admin vs Petani via `app_metadata.role` + RLS |
| Build | EAS `preview` APK, nama **AgrobioStore**, ikon kustom |
