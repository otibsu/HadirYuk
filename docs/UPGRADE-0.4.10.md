# HadirYuk v0.4.10 — Operational Dashboard

Patch untuk basis v0.4.9 (frontend). Tidak memerlukan SQL, Edge Function atau perubahan environment variables. Terapkan hanya jika v0.4.9 telah terpasang. Simpan commit/branch sebelumnya agar bisa rollback.

## Perubahan
- Dashboard sekolah (admin, kepala sekolah, operator, Super Admin saat membuka sekolah): ringkasan sesuai tanggal WIB, tren tujuh hari dengan tombol hari interaktif, kontrol periode dan muat ulang, rincian masuk/pulang dan status administratif.
- Data menggunakan `hy_daily` dengan `school_id` melalui query layer sebelumnya dan rentang tujuh hari. Data kosong ditandai —, bukan nol. Jumlah masuk/pulang bukan persentase dan bukan status penjemputan. Akses cepat mengikuti daftar menu yang sudah diotorisasi.
- Super Admin: pencarian email, filter role/status dan reset pada halaman anggota sekolah (maksimal 50 baris per halaman, bukan pencarian lintas seluruh database). Tidak mengubah RPC manajemen akun atau MFA.
- Tata letak dan komponen bersama dirapikan, termasuk formulir, tabel, navigasi dan tampilan sempit. Cache shell diberi versi baru; alur pembaruan manual v0.4.9 tetap dipertahankan.

## Instalasi
1. Ekstrak ZIP patch ke root repository HadirYuk v0.4.9, ganti file yang ada. Jangan menghapus file lain.
2. Commit ke branch main. Jika pengujian lokal tersedia: `npm install`, `npm test`, `npm run build` (Node 22).
3. Pastikan deployment Vercel commit terbaru berstatus Ready. Uji di tab incognito. Pada PWA yang sudah aktif, selesaikan pekerjaan/scan dahulu sebelum menerima pembaruan. Jangan hapus IndexedDB atau Site Data.
4. Login tiap role, pilih tanggal dan hari pada grafik, periksa angka terhadap Rekap kehadiran atau tabel `hy_daily`, coba hari kosong dan muat ulang. Uji pada ponsel, tablet, dan desktop. Pada Super Admin pilih sekolah, filter email/status/role pada daftar, kemudian reset filter dan cek pagination.

## Batasan pengujian
- 72 unit/contract tests lokal lulus (termasuk 4 tambahan), parse sintaks TS/TSX dan JS lulus. 32 simulasi layout Chromium (4 role x 8 viewport) menggunakan HTML representatif dan CSS program; bukan render React production atau pengujian fisik.
- npm install tidak selesai dalam batas percobaan di lingkungan ini; full typecheck/build, query Supabase nyata dan deployment Vercel belum diverifikasi.
- Pembuatan akun tetap memakai backend v0.4.7 (SQL keamanan v0.4.5). Jika CORS masih terjadi, periksa status deployment/log `user-admin`; patch ini bukan perbaikan koneksi backend.
- Reset password, editor kartu, portal orang tua, Smart Pickup, backup dan audit center lengkap belum termasuk patch ini.
