# Naskah Presenter — AgrobioStore (UAP Pemrograman Mobile)

Panduan bicara per slide. Naskah yang sama juga tersimpan di **Catatan Pembicara (Speaker Notes)** pada file PPTX.

> Total estimasi presentasi: ±3 menit 45 detik (batas UAP 4 menit).

---

## Slide 1

```text
SLIDE 1 — PEMBUKAAN (≈20 detik)

Tampilkan: judul aplikasi + mockup beranda.

KALIMAT PEMBUKA:
"Selamat pagi/siang. Kami dari Tim AgrobioStore. AgrobioStore adalah toko digital kebutuhan pertanian biosistem — mulai dari benih, pupuk, alat, sampai fitur lapangan seperti GPS, kamera, cuaca, dan notifikasi."

POIN KUNCI:
- Aplikasi dibangun dari Modul 1 sampai Modul 6 dan dilengkapi autentikasi serta RBAC Admin vs User.
- Tampilkan identitas: Expo SDK 58, TypeScript strict, dan build APK melalui EAS.

TRANSISI:
"Berikutnya kami jelaskan masalah yang ingin diselesaikan aplikasi ini."
```

---

## Slide 2

```text
SLIDE 2 — LATAR BELAKANG (≈20 detik)

TUJUAN SLIDE: menjelaskan alasan aplikasi dibuat.

POIN YANG DIJELASKAN (tunjuk tiap kartu):
1. Kebutuhan tani tersebar → AgrobioStore menyatukan katalog, keranjang, dan checkout dalam satu database.
2. Cuaca menentukan keputusan tanam → data Open-Meteo API real-time untuk wilayah Malang.
3. Lahan perlu dicatat → GPS, kamera, dokumen, dan notifikasi pengingat dalam satu alur.

KALIMAT KUNCI:
"Jadi AgrobioStore bukan sekadar katalog produk, tetapi pendamping kerja petani."

TRANSISI:
"Untuk itu, aplikasinya kami rancang secara modular."
```

---

## Slide 3

```text
SLIDE 3 — ARSITEKTUR & TECH STACK (≈25 detik)

JELASKAN 4 LAPISAN DARI ATAS KE BAWAH:
1. UI Layer — Expo Router, 11 layar, StyleSheet + inline style, Stack.Protected.
2. State Layer — tiga context: AuthContext, CartContext, NotificationContext.
3. Service Layer — orderService, missionService, weatherService, notificationService, deviceFeedbackService.
4. Data & Device — Supabase (Auth + PostgreSQL + RLS), AsyncStorage, SecureStore, Open-Meteo API, dan modul Expo Location/Camera/DocumentPicker/Haptics/Network.

POIN KUNCI:
- Pemisahan lapisan membuat kode modular dan mudah dirawat.
- Tanpa .env Supabase, service otomatis memakai AsyncStorage (mode preview lokal).

TRANSISI:
"Lapisan UI, state, dan service-nya memenuhi Modul 1 sampai 3."
```

---

## Slide 4

```text
SLIDE 4 — MODUL 1–3 (≈25 detik)

MODUL 1 — Sintaks & UI:
- Custom function & loops: describeWeather(), summarizeOrders().
- Type & Array of Object: Product[], OrderRecord, WeatherInfo.
- Inline & external styles: styles.ts + style per layar.

MODUL 2 — State & Navigasi:
- useState & useEffect untuk state lokal dan efek sinkronisasi.
- push(), back(), dan replace() dari Expo Router.
- _layout.tsx dan Stack.Screen, termasuk Stack.Protected untuk auth & role.

MODUL 3 — Async & API:
- fetch() Open-Meteo → objek WeatherInfo sesuai interface.
- Async custom getWeatherFromApi() dan async pre-built fetch().
- Promise memakai .then(), resolve(), reject() di getWeatherWithPromise().

KALIMAT KUNCI:
"Semua kode ini lolos pengecekan TypeScript strict tanpa error."

TRANSISI:
"Setelah UI dan data berjalan, bagian berikutnya adalah autentikasi dan penyimpanan."
```

---

## Slide 5

```text
SLIDE 5 — MODUL 4 & AUTENTIKASI (≈20 detik)

SEBELUM LOGIN:
- Hanya layar (auth) yang aktif melalui Stack.Protected guard={!user}.
- Pengguna memilih login cloud Supabase atau Mode Preview Lokal sebagai Petani / Admin.

SESUDAH LOGIN:
- guard={!!user} membuka seluruh fitur (app): katalog, keranjang, checkout, cuaca, perangkat, notifikasi, pesanan, dan misi.

PENYIMPANAN PERMANEN:
- AsyncStorage: keranjang, pesanan, misi, sesi preview.
- SecureStore: sesi login Supabase.
- Supabase PostgreSQL + RLS untuk data cloud.
- Data tetap ada setelah aplikasi ditutup dan dibuka kembali.

TRANSISI:
"Selain menyimpan data, aplikasi juga mengakses perangkat keras lewat Modul 5."
```

---

## Slide 6

```text
SLIDE 6 — MODUL 5 DEVICE ACCESS (≈20 detik)

LIMA PUSTAKA EXPO NATIVE:
- expo-location → GPS titik lahan, alamat checkout terisi otomatis.
- expo-camera → dokumentasi foto tanaman (depan/belakang).
- expo-document-picker → memilih dokumen atau bukti transfer.
- expo-haptics → umpan balik getar (library tambahan pertama).
- expo-network → diagnostik koneksi & jenis jaringan (library tambahan kedua).

BUKTI:
Dokumentasi alur logika 8 halaman: docs/DOKUMENTASI_ALUR_LOGIKA_MODUL5.pdf di repositori GitHub.

TRANSISI:
"Selain sensor perangkat, ada juga notifikasi push di Modul 6."
```

---

## Slide 7

```text
SLIDE 7 — MODUL 6 PUSH NOTIFICATION (≈20 detik)

JENIS NOTIFIKASI:
- Lokal instan & terjadwal 5 detik dengan deep link (→ /weather) serta fallback ke beranda.
- Alarm harian DAILY pukul 07:00 / 12:00 / 17:00.
- Remote push: ambil ExponentPushToken via EAS projectId, lalu kirim dari expo.dev/notifications.
- Antrean jadwal bisa dibatalkan per ID tanpa menghapus jadwal lain.

LIFECYCLE & ROUTING:
- Foreground, tap, dan cold-start ditangani di src/app/_layout.tsx.
- Payload data.screen menentukan layar tujuan, lalu dicatat di Log Notifikasi.

TRANSISI:
"Bagian penting berikutnya adalah pembatasan akses berbasis peran."
```

---

## Slide 8

```text
SLIDE 8 — RBAC ADMIN VS USER (≈25 detik)

PETANI (USER):
- Belanja, checkout, cek cuaca, pakai fitur perangkat & notifikasi, kelola pesanan dan misi milik sendiri.
- Tombol Panel Admin tidak tampil dan rute /admin tidak terdaftar.

ADMIN:
- Semua akses User + Panel Admin: melihat semua pesanan, ringkasan omzet & status, lalu Proses → Selesai atau Batalkan.

IMPLEMENTASI BERLAPIS:
1. Stack.Protected guard={isAdmin} di (app)/_layout.tsx.
2. Redirect ke "/" di admin.tsx bila bukan admin.
3. Policy RLS Supabase memeriksa app_metadata.role = 'admin' dari JWT.
   (Role tidak diambil dari user_metadata agar pengguna tidak bisa menaikkan perannya sendiri.)

TRANSISI:
"Sekarang kami tunjukkan alur penggunaannya secara langsung."
```

---

## Slide 9

```text
SLIDE 9 — ALUR LIVE DEMO (≈15 detik)

URUTAN DEMO:
1. Masuk sebagai Petani (Mode Preview Lokal).
2. Tambah produk dari katalog ke keranjang.
3. Checkout dan isi alamat (bisa dari GPS).
4. Cek Info Cuaca dan Pusat Notifikasi.
5. Keluar, lalu masuk sebagai Admin.
6. Buka Panel Admin → klik Proses pada pesanan → Selesaikan.

HAL YANG DIAMATI AUDIENS:
- Badge role berubah (PETANI → ADMIN) dan tombol Panel Admin hanya muncul untuk Admin.
- Data pesanan tetap tersimpan setelah aplikasi dibuka ulang.

TRANSISI:
"Selain fitur, kami juga menjaga kualitas kode dan UI."
```

---

## Slide 10

```text
SLIDE 10 — KUALITAS & PENGUJIAN (≈15 detik)

HASIL VERIFIKASI:
- tsc --noEmit: 0 error, TypeScript strict.
- Expo Doctor: 20/20 check lulus, dependensi SDK 58 selaras.
- Bundle Android (expo export): 1.325 modul, 3,6 MB Hermes bundle.
- Dokumentasi alur logika: 8 halaman PDF.

KUALITAS KODE & UI/UX:
- Struktur modular: app, context, services, lib, types dengan alias @/.
- Fallback offline AsyncStorage saat Supabase belum aktif, error handling, tombol coba lagi.
- Design system konsisten (hijau-krem), komponen kartu rounded, ikon peluncur kustom.
- Siap perangkat nyata: SafeArea, ScrollView, KeyboardAvoidingView, izin perangkat jelas.

TRANSISI:
"Terakhir, kami tunjukkan proses build APK-nya."
```

---

## Slide 11

```text
SLIDE 11 — BUILD & RILIS (≈15 detik)

PERINTAH BUILD:
eas build -p android --profile preview

HASIL:
- Standalone APK + QR code (eas.json profil preview: distribution internal, android buildType apk).

IDENTITAS APLIKASI:
- Display name: AgrobioStore · package: com.agrobiostore.demo.
- Ikon peluncur kustom: icon, adaptive foreground/background, monochrome, dan notification icon.

CATATAN DEMO:
- Sebelum presentasi, ganti kotak "QR UNDUHAN APK" dengan QR APK hasil eas build.
- QR kecil di kanan bawah mengarah ke repositori GitHub.

TRANSISI:
"Demikian presentasi kami."
```

---

## Slide 12

```text
SLIDE 12 — PENUTUP & Q&A (≈5 detik)

KALIMAT PENUTUP:
"Terima kasih. Kami siap menjawab pertanyaan dan mendemonstrasikan aplikasi secara langsung."

ANTISIPASI PERTANYAAN:
- Kenapa role dari app_metadata? Agar pengguna tidak bisa mengubah perannya sendiri; app_metadata hanya bisa diubah server/service role.
- Bagaimana data bertahan tanpa internet? Operasi order/misi memakai AsyncStorage saat Supabase tidak dikonfigurasi.
- Apakah remote push jalan di Expo Go? Untuk Android SDK 53+ tidak; gunakan development build/APK. Notifikasi lokal tetap dapat diuji di Expo Go.
- Kenapa memilih Supabase? Autentikasi + PostgreSQL + RLS siap pakai dan mudah diintegrasikan dengan React Native.
```

---
