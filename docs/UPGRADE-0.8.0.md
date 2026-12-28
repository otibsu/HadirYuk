# HadirYuk v0.8.0 — Smart Analytics & Reporting

## Prasyarat
Patch ini berdasarkan v0.7.0 yang sudah diterapkan. Jangan hapus data, proyek Supabase, atau konfigurasi Vercel. Cadangkan database dan repository sebelum pembaruan.

## A. Supabase
1. Buka proyek HadirYuk → SQL Editor → New query.
2. Salin **seluruh** isi `supabase/migrations/202612280009_reporting.sql`, lalu Run.
3. Pastikan berhasil. SQL bersifat aditif, transaksi, dapat dijalankan ulang; menambah/mengganti hanya fungsi laporan, bukan tabel/data/scan QR atau akun. Jika error, simpan pesan lengkapnya dan jangan mengulangi migrasi lama secara membabi buta.

Tidak diperlukan SMTP, konfigurasi Auth baru, service-role key di frontend, atau deploy Edge Function baru. Pengaturan lupa kata sandi yang sebelumnya dinonaktifkan tetap berlaku.

## B. GitHub/Vercel
1. Ekstrak ZIP dan unggah hanya file yang ada di patch ke path yang sama pada repository HadirYuk. Jangan mengunggah ZIP sebagai kode.
2. Commit perubahan. Tunggu deployment Vercel; environment variables lama tetap digunakan.
3. Buka aplikasi; refresh bila service worker masih memakai versi lama. Cek v0.8.0.
4. Login sebagai admin sekolah atau kepala sekolah; pilih **Rekap kehadiran**. Super Admin memilih sekolah terlebih dahulu. Operator tidak mendapat menu laporan rinci.
5. Pilih periode, kelompok, kelas/jabatan, nama/ID, lalu Terapkan filter. Pilih tab Ringkasan, Per kelas, Per profil, Catatan rinci. Ekspor sesuai kebutuhan. Saat migrasi belum terpasang, aplikasi menampilkan rekap dasar lama dan tombol periksa migrasi.

## C. Definisi dan batas laporan
- Hadir mencakup hadir tepat waktu + terlambat. Pulang merupakan bagian dari catatan hadir, bukan kategori status terpisah.
- Persentase hadir = hadir / semua catatan status tercatat dalam filter, bukan tingkat hadir terhadap seluruh profil wajib hadir. Tidak ada catatan bukan Alpa. Modul Belum tercatat v0.7.0 menangani hari berjalan.
- Riwayat memakai nama, ID, kelas, jenis dan tahun saat catatan dibuat. Satu profil dapat menjadi lebih dari satu kelompok bila pindah kelas/tahun. Belum ada denominator historis dari daftar siswa wajib hadir.
- Maksimal 93 hari per permintaan, sampai hari ini menurut WIB. Pilihan kelas berasal dari catatan periode/kelompok yang dimuat sebelumnya, maksimal 500. Terapkan periode/kelompok dahulu untuk memperbarui opsi.
- Ringkasan total, harian, monitor 10 teratas dihitung dari semua catatan cocok, bukan dari 5.000 baris awal. Bila lebih dari 1.000 kelompok kelas atau 5.000 kelompok profil, daftar bagian tersebut tidak ditampilkan/diekspor; persempit filter. Excel ringkasan memuat rekap profil lengkap bila masih dalam batas. PDF ringkasan memuat total, harian, kelas dan dua daftar pemantauan (bukan daftar semua profil).
- Catatan rinci dimuat 100 per halaman; Excel catatan maksimal 5.000, PDF catatan maksimal 300. Ekspor ulang mengambil data terbaru dalam satu permintaan terpisah; perubahan absensi di antara pemuatan dan ekspor dapat menyebabkan hasil berbeda, periksa waktu data di file.
- PDF menggunakan font Latin bawaan; aksara di luar jangkauan dapat diganti tanda tanya. Gunakan Excel untuk nama beraksara lain.
- Simpan file laporan sebagai data internal sekolah; jangan unggah ke repositori publik atau bagikan tanpa kewenangan.

## D. Pengujian
Jalankan `npm test` dan `npm run build`. Uji juga peran admin, kepala sekolah, operator, Super Admin serta filter dan ekspor dengan data nyata sekolah pada deployment sendiri. SQL diuji dalam PostgreSQL lokal PGlite dengan data sintetis; browser diuji dengan API simulasi, bukan koneksi data produksi. Tidak ada perubahan pada database produksi dari pembuatan patch ini.

### Hasil QA pengembangan
- 130 unit test lulus; build TypeScript/Vite berhasil (peringatan ukuran chunk XLSX, bukan kegagalan).
- PostgreSQL lokal: migrasi dijalankan dua kali, agregasi status/kelas/profil, filter, penolakan lintas sekolah/role, 6.001 catatan dalam rentang 30 hari, paging dan batas ekspor, serta jumlah data tetap setelah laporan.
- Chromium dengan API simulasi: admin pada 320, 375, 768 dan 1440 px; Super Admin pada 1440 px; kepala sekolah dan operator pada 375 px; fallback rekap dasar.
- Excel enam sheet ringkasan dan Excel detail 230 baris; angka nol awal ID dipertahankan dan nama menyerupai formula tetap teks. PDF ringkasan 3 halaman dan PDF detail 12 halaman pada fixture pengujian; pemeriksaan batas teks halaman lulus.
