# 📱 Dynamic Island — Aplikasi Musik, Waveform & Tweak Center untuk iPhone 11

Proyek ini berisi **2 cara** untuk menjalankan aplikasi Dynamic Island di **iPhone 11** langsung dari Windows (tanpa perlu punya Mac/Xcode):

1. **Aplikasi Native iOS (`.ipa`)** — Dibungkus dengan SwiftUI + `WKWebView` + `AVAudioSession` (audio tetap jalan walau tombol silent aktif), di-compile otomatis gratis lewat **GitHub Actions macOS**, lalu dipasang ke iPhone 11 menggunakan **Sideloadly** atau **AltStore**.
2. **Aplikasi PWA Fullscreen** — Siap deploy gratis ke **GitHub Pages** (atau dibuka lewat Wi-Fi lokal), tinggal **Share → Add to Home Screen** di Safari iPhone 11, tampil layar penuh dengan ikon PNG 180×180 dan **tidak pernah kedaluwarsa tiap 7 hari**.

---

## 📲 Cara 1: Install Aplikasi Native `.ipa` ke iPhone 11 (dari Windows)

1. Buat repository baru di **GitHub** (misal `dynamic-island-ip11`), lalu upload/push seluruh isi folder ini ke branch `main`.
2. Buka tab **Actions** di repository GitHub Anda → pilih workflow **`Build iOS IPA (iPhone 11)`** → tunggu ±2–3 menit sampai centang hijau.
3. Di bagian **Artifacts**, klik dan download **`DynamicIsland-iPhone11-IPA`** → ekstrak sehingga Anda mendapat file **`DynamicIsland-iPhone11.ipa`**.
4. Di Windows, buka **Sideloadly** (https://sideloadly.io) atau **AltStore**:
   - Sambungkan **iPhone 11** dengan kabel Lightning ke PC.
   - Tarik file `DynamicIsland-iPhone11.ipa` ke Sideloadly → masukkan Apple ID Anda → klik **Start**.
5. Di iPhone 11: buka **Settings → General → VPN & Device Management** → pilih Apple ID Anda → ketuk **Trust**.
6. Buka ikon **Dynamic Island** di layar utama iPhone 11!

> **Catatan Apple ID gratis:** Aplikasi sideload biasa berlaku 7 hari lalu perlu di-refresh ulang lewat Sideloadly/AltStore (kecuali memakai akun Developer atau TrollStore).

---

## 🌐 Cara 2: Pasang sebagai Aplikasi PWA Fullscreen (Tanpa Kabel & Tanpa Expired 7 Hari)

### Opsi A — Online via GitHub Pages (Gratis & Permanen)
1. Setelah push ke GitHub, buka **Settings → Pages** → pada *Build and deployment* pilih **GitHub Actions**.
2. Workflow **`Deploy PWA to GitHub Pages`** akan otomatis menerbitkan link aplikasi Anda (`https://<username>.github.io/<nama-repo>/`).
3. Buka link tersebut di **Safari iPhone 11** → ketuk tombol **Share (⬆️)** → pilih **Add to Home Screen (Tambah ke Layar Utama)**.

### Opsi B — Langsung via Wi-Fi Lokal
1. Jalankan di PC:
   ```powershell
   node server.js
   ```
2. Pastikan PC dan iPhone 11 tersambung ke **Wi-Fi yang sama**, lalu buka alamat `http://<IP-WiFi-PC>:3000` di **Safari iPhone 11** → **Share → Add to Home Screen**.

---

## ✨ Fitur Utama
- **Dynamic Island Interaktif (Compact ↔ Expanded ↔ Toast)** dengan animasi spring iOS.
- **Pemutar Musik + Waveform Live 60 FPS** (4 track lo-fi/synth bawaan + tombol **`+ MP3/M4A`** untuk memutar file lagu lokal di iPhone 11).
- **Focus Work Timer** (`1m / 5m / 25m`) di tab Expanded & tampilan hitung mundur di kapsul Compact.
- **🛠️ Tweak Center (Safe UI):** Preset gaya **iPhone 11 / 14 Pro / 15 Pro / 16 Pro**, **Apple Intelligence Glow**, **Always-On Display (AOD)**, **Boot Chime**, **Persentase Baterai**, **Simulasi Charging Limit**, serta **Backup & Restore JSON**.
- **📐 Kalibrasi Notch iPhone 11:** Geser posisi atas, lebar kapsul, dan skala agar menyatu pas dengan notch iPhone 11 Anda.
