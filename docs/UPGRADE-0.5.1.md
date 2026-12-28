# HadirYuk v0.5.1 — School Branding & ID Card Studio

Paket patch dari v0.5.0. Jangan hapus file yang tidak berubah.

## A. Update tanpa SMTP

Tidak perlu email pengirim, SMTP, konfigurasi Firebase, maupun Edge Function baru. Biarkan VITE_HY_RECOVERY_ENABLED tidak disetel atau false. Akun, login, fitur absensi, QR, dan PWA tetap berjalan dengan konfigurasi sebelumnya.

1. Backup/commit repository sebelumnya.
2. Ekstrak patch lalu salin isi ke repo HadirYuk, pertahankan struktur folder dan timpa file yang sama.
3. Commit/push ke branch deployment Vercel dan tunggu build selesai. Versi 0.5.1 terlihat pada login/sidebar.
4. Jika PWA menawarkan Perbarui, simpan pekerjaan dahulu kemudian klik. Antrean scan tidak dihapus.
5. Studio langsung dapat digunakan untuk pratinjau dan cetak sementara sekalipun belum menjalankan SQL baru.

## B. Simpan desain identitas per sekolah (satu SQL, disarankan)

Di Supabase Dashboard project HadirYuk:
1. Buka SQL Editor → New query.
2. Buka file supabase/migrations/202612280006_school_branding.sql dari patch. Salin **seluruh isi file** ke SQL Editor.
3. Klik Run. Pesan sukses dapat berupa "Success. No rows returned."
4. Buka ulang/muat ulang HadirYuk. Login sebagai Admin sekolah atau Super Admin, buka sekolah tersebut → Data master → Buka studio.
5. Pilih/unggah desain dan klik Simpan desain.

SQL bersifat aditif dan dapat dijalankan ulang. SQL hanya menambahkan kolom branding dan branding_revision di hy_schools serta RPC hy_save_school_branding. Tidak menghapus/mengubah data lama, QR, pengguna, role, Auth, RLS, aturan notifikasi atau Edge Function. Migrasi sebelumnya harus sudah terpasang, termasuk fungsi lock_school, member dan log pada schema hy_private.

Jika Supabase belum disiapkan untuk fitur ini, studio menampilkan "Mode sementara". Anda tetap dapat mengubah desain dan mencetak; desain sementara hilang saat meninggalkan halaman atau memuat ulang. Klik Cek migrasi untuk memuat konfigurasi server setelah SQL dijalankan. Jangan menambahkan akses UPDATE publik atau menonaktifkan RLS.

## C. Cara menggunakan Studio ID Card

1. Data master → Buka studio.
2. Unggah logo (PNG/JPG/WebP maksimal 5 MB; aplikasi mengompresi logo ke PNG persegi kecil tanpa mengubah proporsi). Logo tersimpan akan ditampilkan juga pada identitas sekolah di sidebar seluruh role.
3. Pilih Modern, Ceria, atau Formal; pilih palet atau warna kustom.
4. Atur apakah foto dan kelas/jabatan dicetak.
5. Pilih 9 kartu (3×3) atau 6 kartu (2×3) pada A4, dengan jarak antar kartu 2–8 mm.
6. Di HP, pindah antara tab Pengaturan dan Pratinjau. Pada desktop kedua panel berdampingan.
7. Pratinjau: pilih contoh kartu pelajar, guru, atau karyawan (contoh tidak mempunyai QR aktif). Pilih profil aktif yang sudah dimuat untuk menampilkan kartu sebenarnya. Foto profil berasal dari foto yang sudah diunggah melalui data master. Jika tidak ada foto, kartu menampilkan placeholder; matikan opsi foto bila tidak diperlukan.
8. Klik Simpan desain setelah SQL berhasil. Admin sekolah hanya dapat menyimpan desain sekolah sendiri; Super Admin dapat menyimpan desain sekolah yang sedang dibuka. Konflik perubahan di perangkat lain ditolak sampai memuat desain terbaru.
9. Di daftar profil, klik Cetak pada profil aktif atau pilih beberapa profil dan tekan Cetak. Kartu nonaktif dilewati, maksimum 200 kartu per proses; untuk HP dengan RAM terbatas disarankan cetak beberapa puluh per batch.
10. File PDF A4 berisi kartu portrait 53,98 × 85,60 mm dengan garis potong. Cetak menggunakan Actual size / 100%, nonaktifkan Fit to Page; periksa hasil fisik awal menggunakan penggaris.

## D. Keamanan

- Logo menerima PNG raster kecil yang dikompresi dari browser; RPC memeriksa panjang, struktur awal/akhir PNG dan dimensi yang diizinkan. Tidak menerima URL eksternal atau SVG.
- Tidak memakai service role di browser. Hak tulis melalui RPC yang memanggil lock_school dengan role admin dan memastikan keanggotaan/akses aktif. RLS sebelumnya tetap.
- Perubahan branding diberi nomor revisi agar perubahan dari dua perangkat tidak diam-diam saling menimpa. Audit hanya mencatat revisi, template dan keberadaan logo, bukan isi gambar.
- QR merupakan token yang sama persis dengan data master. Perubahan gaya, logo, atau foto tidak membuat token baru. Hanya kartu aktif dan QR valid boleh dicetak.
- QR kartu aktif dan PDF berisi identitas pribadi. Jangan membagikan file kartu atau tangkapan layar pratinjau aktif secara terbuka. Untuk contoh publik, gunakan pratinjau contoh tanpa QR aktif.
- Tanpa SMTP, fitur pemulihan email tetap tidak aktif. Jangan ubah VITE_HY_RECOVERY_ENABLED menjadi true sampai konfigurasi email benar-benar tersedia.

## E. Verifikasi

- TypeScript dan Vite production build berhasil; paket hanya berisi file berubah.
- 99 tes Node lulus, termasuk validasi desain, ukuran CR80 A4, visual sample nonaktif, QR asli, dan kontrak RPC.
- Migrasi dijalankan dua kali menggunakan PostgreSQL WASM lokal dengan tabel/role/gerbang otorisasi uji dari sumber yang ada. 12 pemeriksaan lulus: admin sekolah dan global dapat menyimpan; lintas sekolah, role tidak berwenang, akun nonaktif, anon, UID kosong, UPDATE langsung, revisi usang, dan payload tidak valid ditolak. PNG raster 192px diterima; audit tidak menyertakan gambar.
- Chromium diuji dengan API simulasi, bukan Supabase/Vercel produksi. Admin sekolah pada lebar 320, 375, 768, 1024, 1440; Super Admin 375 dan 1440; Kepala sekolah dan Operator 375. Tes tambahan mode tanpa migrasi dan SMTP nonaktif.
- PDF hasil cetak diuji pada HP simulasi dan desktop; A4 dan posisi kartu 53,98 × 85,60 mm terverifikasi. Token QR dari gambar PDF dibaca kembali dengan ZXing dan cocok dengan token profil. Uji cetak fisik dan scanner HP/perangkat produksi tetap diperlukan.
- PWA menggunakan generator manifest sebelumnya; browser UI QA tanpa service worker untuk menghindari cache lama. Modul administrasi masih memberi peringatan chunk besar Vite tetapi tetap lazy-loaded.
