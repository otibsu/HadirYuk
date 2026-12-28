# HadirYuk v0.6.0 — Smart Attendance & Scanner Workspace

Patch ini dibuat dari v0.5.1, tidak menggantikan sumber lengkap. Jangan hapus file yang tidak ada di patch.

## 1. GitHub dan Vercel

1. Sebelum update, selesaikan/sinkronkan antrean absensi yang tertunda jika memungkinkan, dan commit/backup versi sebelumnya.
2. Ekstrak ZIP ke akar repo, pertahankan susunan folder, timpa file yang sama dan commit semua file baru/berubah. Jangan upload ZIP sebagai pengganti sumber lengkap.
3. Tunggu deployment Vercel berhasil. Versi v0.6.0 tampil di login/sidebar. Jika memakai PWA terpasang, simpan pekerjaan dan pilih Perbarui setelah notifikasi muncul.
4. Tidak perlu project Supabase baru, SMTP, Firebase, Edge Function baru, service role key pada frontend, atau environment variable tambahan. VITE_HY_RECOVERY_ENABLED boleh tetap false atau tidak disetel.

## 2. SQL opsional: daftar perangkat otomatis

Supabase Dashboard → project HadirYuk → SQL Editor → New query. Salin seluruh isi:
`supabase/migrations/202612280007_scanner_stations.sql` lalu klik Run. SQL aman dijalankan ulang setelah migrasi core sebelumnya.

RPC hy_my_scanner_stations hanya mengembalikan nama dan ID perangkat aktif yang ditugaskan ke akun admin sekolah/operator aktif tersebut; tidak menambah akses tabel atau membuka QR/identitas. Pencatatan tetap melalui hy_action('scanAttendance') dengan validasi perangkat, role, sekolah, QR, hari, duplikasi server dan event ID yang sudah ada. Tidak ada perubahan tabel, data, user, QR lama, atau notifikasi WhatsApp.

Tanpa SQL, perangkat dapat diketik manual seperti sebelumnya. Bila tidak muncul, klik Muat ulang perangkat. Jika daftar kosong setelah migrasi, admin sekolah harus menetapkan perangkat pada Pengaturan → Perangkat scanner. Isi ID perangkat unik, nama dan UID admin/operator aktif di sekolah yang sama. Akun Super Admin global tidak digunakan sebagai operator pemindai.

## 3. Menggunakan scanner

1. Login Admin sekolah atau Operator → Scanner absensi.
2. Pilih stasiun yang aktif dan jenis absensi Masuk atau Pulang. Tidak ada auto-switch masuk/pulang; operator harus memilih mode untuk menghindari pencatatan pulang yang tidak disengaja.
3. Pilih Kamera atau USB / Bluetooth. Kamera perlu HTTPS dan izin, arahkan kartu pada area QR. Lepaskan kartu dari pandangan kamera sebelum memindai ulang; kartu yang terus tampak ditekan agar tidak menghasilkan pembacaan terus-menerus. Opsi kamera dan lampu mengikuti kemampuan perangkat/browser. Untuk USB/Bluetooth, ketuk input token, atur scanner mengirim Enter atau Tab, atau klik Catat absensi.
4. Tampilan kuning Tersimpan lokal berarti belum sah. Hijau berarti server mengonfirmasi; Sudah tercatat adalah duplikat, bukan pencatatan kedua. Merah perlu diperiksa. Waktu resmi server WIB; jam pada header mengikuti jam perangkat.
5. Ringkasan sekolah hari ini dibaca dari agregat hy_daily melalui Realtime/polling. Angka bukan data perangkat saja dan bukan persentase kehadiran. “—” berarti belum ada ringkasan atau belum berhasil dibaca.
6. Hasil identitas otomatis disembunyikan sekitar 8 detik setelah konfirmasi. Riwayat menampilkan maksimal 20 respons server terbaru dalam sesi halaman, disembunyikan secara default, bukan rekap permanen. Jangan memotret/membagikan nama siswa. Untuk data lengkap gunakan Rekap kehadiran sesuai role.
7. Kiosk adalah layar penuh (fallback layout bila fullscreen tidak didukung). Keluar kiosk untuk kembali ke menu. Kiosk bukan penguncian perangkat OS.

## 4. Offline dan antrean

- Antrean tetap memakai database IndexedDB v1; tidak dihapus saat upgrade. Menyimpan secara atomik sebelum mengirim; pembacaan berikutnya tidak menunggu jaringan. Semua perangkat pada akun/sekolah yang sama disinkronkan berurutan sesuai waktu tangkap. Tidak mencampur akun atau sekolah. Batas 500 antrean per akun/sekolah, termasuk gagal. Batas 30 penulisan lokal yang sedang menunggu. Bila ada pesan gagal simpan, pindai kartu tersebut ulang.
- Browser menunjukkan antrean offline sampai koneksi benar-benar mengizinkan server menyimpan. Server menggunakan jam saat menerima scan, bukan memercayai jam tangkap klien. Scan lewat hari WIB ditolak dan harus ditangani admin; periksa koreksi di rekap jika offline menyebabkan keterlambatan yang tidak sesuai.
- Jaringan gagal, sesi kedaluwarsa atau izin perangkat bermasalah: antrean dipertahankan, event ID tidak berubah, retry tiap sekitar 8–10 detik setelah kegagalan. Tombol Sinkronkan dapat mencoba langsung. Jika perangkat dicabut, hubungi admin; jangan memindah token ke akun/perangkat lain.
- Bila antrean yang menghalangi tidak dapat disinkronkan, periksa rekap terlebih dahulu, lalu tandai perlu koreksi dengan konfirmasi. Catatan gagal tetap tersimpan untuk ditangani. Hapus catatan gagal hanya setelah admin memverifikasi/mengoreksi rekap. Jangan hapus data browser atau logout sebelum sinkronisasi; gunakan akun/perangkat yang sah. Penyimpanan browser lokal bisa hilang karena reset, kebijakan OS, atau private browsing.
- Server menjamin satu catatan per orang/tanggal dan satu kejadian per ID; UI tidak menganggap status lokal sebagai absensi resmi. QR statis dapat disalin, identitas harus diperiksa.

## 5. Pemeriksaan sebelum penggunaan operasional

- Login admin, operator, kepala sekolah dan super admin; pastikan hanya admin/operator sekolah bisa memakai scanner.
- Daftarkan stasiun untuk akun operator, jalankan scan masuk 2 kartu valid kemudian scan ulang, lalu gunakan mode pulang. Periksa rekap dan agregat harian.
- Uji jaringan terputus dengan beberapa kartu, pindah stasiun, koneksikan kembali; periksa antrean kosong setelah konfirmasi. Jika pesan ditolak atau jaringan gagal, gunakan prosedur bagian 4.
- Uji kamera HP depan/belakang, scanner USB/BT dan cetak QR asli secara langsung. Kecepatan bergantung perangkat/koneksi/server; tidak ada jaminan throughput tertentu.
- Tidak mengubah kebijakan jam resmi/pulang sekolah; fitur pembatasan jadwal dan dispensasi direncanakan terpisah.
