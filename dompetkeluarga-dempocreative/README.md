# DompetKeluarga v4.0 — by dempocreative

Aplikasi pengelola keuangan keluarga real-time untuk pasangan (Suami & Istri) berbasis **React + Vite + Tailwind CSS + Firebase (Auth & Cloud Firestore)** yang siap di-deploy menjadi **Progressive Web App (PWA)** dan dipasang langsung di layar utama HP Android maupun iPhone.

---

## Langkah 1: Siapkan Database & Login Gratis di Firebase (5 Menit)

1. Buka [console.firebase.google.com](https://console.firebase.google.com/) dan login menggunakan akun Google Anda.
2. Klik **Add project / Tambah proyek**, beri nama misalnya `dompet-keluarga`, lalu klik **Continue** hingga proyek selesai dibuat.
3. **Aktifkan Login (Authentication):**
   - Di menu kiri, pilih **Build > Authentication**, klik **Get started**.
   - Pada tab **Sign-in method**, aktifkan **Google** dan **Email/Password**, lalu klik **Save**.
4. **Aktifkan Database Real-Time (Cloud Firestore):**
   - Di menu kiri, pilih **Build > Firestore Database**, klik **Create database**.
   - Pilih lokasi terdekat (misal `asia-southeast2` Jakarta atau `asia-southeast1` Singapore), pilih mode **Start in test mode** (nanti bisa diganti dengan isi file `firestore.rules`), lalu klik **Create**.
5. **Salin Konfigurasi Web App:**
   - Klik ikon **Gerigi (Project Settings)** di kiri atas > bagian **Your apps** > klik ikon Web (`</>`).
   - Beri nama `DompetKeluarga Web`, klik **Register app**, lalu salin objek `firebaseConfig` (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).

---

## Langkah 2: Publish Gratis ke Vercel (3 Menit)

1. Ekstrak file ZIP ini dan upload ke repository **GitHub** (atau deploy langsung via Vercel CLI).
2. Buka [vercel.com](https://vercel.com/), login dengan GitHub, klik **Add New > Project**, lalu pilih repository `dompetkeluarga-dempocreative`.
3. (Opsional) Anda bisa memasukkan Environment Variables `VITE_FIREBASE_API_KEY`, dll. di Vercel, **atau** langsung klik **Deploy** dan tempelkan kode `firebaseConfig` langsung dari layar aplikasi saat pertama kali dibuka!
4. Setelah selesai, Vercel akan memberikan link live (misal `https://dompetkeluarga.vercel.app`).
5. **Penting untuk Login Google:** Kembali ke **Firebase Console > Authentication > Settings > Authorized domains**, lalu klik **Add domain** dan masukkan domain Vercel Anda (misal `dompetkeluarga.vercel.app`).

---

## Langkah 3: Pasang di HP Suami & Istri (Install PWA)

1. **Android (Google Chrome):** Buka link Vercel Anda > ketuk menu titik tiga (`⋮`) di kanan atas > pilih **Install app / Tambahkan ke Layar Utama**.
2. **iPhone (Safari):** Buka link Vercel Anda > ketuk tombol **Share** (ikon kotak panah atas) di bawah > pilih **Add to Home Screen**.
3. **Hubungkan Akun Suami & Istri:**
   - Suami login di HP-nya > pilih **Buat Ruang Keluarga** > catat **Kode Undangan 6 Digit** (misal `FAM-842`).
   - Istri login di HP-nya menggunakan akun sendiri > pilih **Gabung Keluarga** > masukkan kode `FAM-842`.
   - Selesai! Saldo bersama, transaksi, target tabungan, dan obrolan kini tersinkronisasi secara real-time.

---
Dikembangkan oleh **dempocreative**
