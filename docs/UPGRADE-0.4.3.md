# HadirYuk v0.4.3 — Responsive UI/UX

Patch untuk repository otibsubagja9-pro/HadirYuk yang telah menggunakan v0.4.2 dan berhasil login sebagai Super Admin.

## Cara update
1. Backup branch main atau buat tag sebelum update.
2. Ekstrak ZIP dan salin file sesuai path yang tertera, menggantikan file lama. Jangan upload ZIP sebagai satu file. Pertahankan semua file lain, termasuk konfigurasi Supabase dan Vercel.
3. Commit/push ke main. Periksa Vercel > Deployments > commit terbaru > Ready. Jika gagal, lihat Build Logs. Jangan nonaktifkan TypeScript.
4. Buka domain production yang benar; uji di tab incognito untuk memeriksa versi baru tanpa service worker lama.
5. Jika browser biasa masih menggunakan versi lama, tutup tab HadirYuk lain, buka DevTools > Application > Service Workers > Unregister; hapus hanya cache HadirYuk lama di Cache Storage, lalu Ctrl+Shift+R. Jangan Clear site data, Local Storage atau IndexedDB, agar antrean absensi offline tetap ada. Jika ada absensi offline, sinkronkan dahulu bila memungkinkan.
6. Uji dashboard global, Kelola akun, Buka sekolah, sidebar (scroll sampai Keluar), Data master (pilih, edit, cetak, foto, status kartu), laporan dan scanner. Pada perangkat scanner, uji fokus HID setelah pergantian mode. Lakukan uji pada iPhone dan Android fisik sebelum penggunaan operasional.

## Perubahan
- Desktop: sidebar tetap dengan scroll mandiri, header sticky dan grid tanpa lebar minimum yang memaksa halaman melebar.
- Tablet (<=900px): sidebar drawer dengan tombol tutup, Escape, focus trap dan kontrol aria; halaman utama memakai lebar penuh.
- HP (<=600px): kartu untuk tabel data master, laporan, koreksi, kenaikan kelas, riwayat WA; pilih semua dan seluruh aksi dipertahankan. Preview Excel tetap tabel yang dapat digeser horizontal; form satu kolom; input 16px dan tombol minimum 44px pada umumnya. Area kiosk menggunakan sticky header.
- Dashboard global: tautan cepat ke sekolah, tambah sekolah, kelola akun dan keanggotaan.
- Versi cache PWA dinaikkan, mekanisme caching lama yang telah diperbaiki tetap dipertahankan.

## Backend
Tidak ada SQL baru. Tidak perlu membuat ulang database, akun, RLS, API key, atau project Vercel. Patch tidak menyentuh akses data, transaksi SQL, kartu QR, maupun format IndexedDB.

## Pengujian aktual
- 36/36 unit & contract test lama, menggunakan source gabungan v0.4.0 + v0.4.1 + v0.4.2 dan patch ini.
- 13 TS/TSX file: transpile syntax diagnostics tanpa error (bukan typecheck penuh). `node --check public/sw.js` lulus.
- 40 pemeriksaan layout Chromium (HTML fixture representatif menggunakan CSS aktual, bukan React runtime / Supabase): workspace, global dashboard, kiosk, login pada 320x568, 360x640, 390x844, 430x932, 667x375, 768x1024, 900x600, 1024x768, 1280x720, 1920x1080. Tidak ada overflow horizontal dokumen; tombol Keluar sidebar, akses aksi tabel, scroll preview Excel, form global, kontrol keluar kiosk dan tombol login dapat dijangkau dalam fixture.
- npm registry: EAI_AGAIN. Full build/typecheck, autentikasi, React runtime, Tailwind build dan pengujian perangkat nyata belum dijalankan. Tidak ada klaim semua perangkat sudah teruji.
