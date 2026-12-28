# HadirYuk v0.7.0 — Smart Schedule & Attendance Rules

Patch dari v0.6.0, bukan sumber lengkap. File yang tidak ada di ZIP tetap dipertahankan.

## 1. Update
1. Sinkronkan antrean scanner bila memungkinkan, backup database dan commit versi sebelumnya di GitHub. Lakukan migrasi di luar jam absensi.
2. Supabase: buka project HadirYuk → SQL Editor → New query. Salin **seluruh isi** `supabase/migrations/202612280008_smart_schedule.sql` dari patch, lalu Run. Migrasi ini diperlukan untuk jadwal dan daftar Belum tercatat, tidak untuk fitur absensi versi lama. Jalankan setelah SQL core dan Super Admin sebelumnya. Tidak perlu mengulang migrasi core atau migrasi branding/stasiun jika sudah terpasang.
3. SQL membuat tabel yang menyimpan versi jadwal dan RPC baru dengan hak akses terbatas, serta memperbarui fungsi `hy_action` yang dipakai scanner lama/baru. Pemeriksaan kompatibilitas di dalam satu transaksi menolak fungsi hy_action yang berbeda dari sumber standar HadirYuk; jika ada error, jangan hapus atau menonaktifkan pengamanan. Kirim pesan error kepada maintainer. SQL dapat dijalankan ulang pada sumber standar.
4. Ekstrak ZIP, salin isi ke root repository, timpa file sesuai struktur folder. Commit dan tunggu deployment Vercel berhasil.
5. Muat ulang HadirYuk; untuk PWA pilih Perbarui setelah menyimpan pekerjaan. Versi 0.7.0 terlihat di login/sidebar.
6. Tidak perlu SMTP, env tambahan, Edge Function baru, Firebase, migrasi data akun, atau QR baru. `VITE_HY_RECOVERY_ENABLED` boleh false atau tidak disetel.

Jika SQL belum dijalankan, Jadwal & kalender dan Belum tercatat memberi petunjuk migrasi. Scanner, koreksi lama, ID Card, serta rekap tetap berfungsi dengan batas keterlambatan lama.

## 2. Jadwal & kalender
- Buka menu Jadwal & kalender sebagai Admin sekolah atau Super Admin dalam workspace sekolah. Kepala sekolah dan operator dapat membaca jadwal, tidak menyimpan.
- Set kelompok Siswa, Guru, Karyawan; untuk tiap hari Senin–Minggu (di HP gunakan pilihan hari), pilih aktif/libur, jam buka scan, target masuk, target pulang, toleransi 0–120 menit, dan apakah Batasi scan berlaku.
- Aturan baru nonaktif secara bawaan. Template awal usulan Senin–Jumat; sesuaikan semua kelompok (termasuk Sabtu bila sekolah aktif). Waktu usulan bukan aturan sekolah Bapak.
- Centang Aktifkan aturan, periksa tanggal berlaku, dan Simpan jadwal. Selalu berlaku **besok WIB**, sehingga tidak mengubah data hari ini atau jadwal historis. Perubahan pada hari yang sama menggantikan rencana besok; perubahan dari tab lain yang lebih baru memerlukan muat ulang.
- Jadwal khusus kelas (maksimum 40 kelas): pilih kelas yang terdaftar, tambahkan jadwal, atur hari dan jam. Jadwal ini menggantikan jadwal umum siswa untuk kelas tersebut, misalnya kelas shift/PKL. Bukan jadwal per siswa dan belum mendukung lintas tengah malam.
- Kalender libur: tambahkan tanggal dan nama hari libur (maksimum 120 tanggal). Libur berlaku untuk semua kelompok, termasuk kelas khusus. Tidak mengambil kalender pemerintah otomatis; petugas memasukkan tanggal sekolah sendiri. Hapus libur yang sudah lewat pada konfigurasi berikutnya jika batas jumlah tercapai.
- Mode nonaktif kembali mengikuti batas keterlambatan lama di Pengaturan sekolah; tidak ada pembatasan hari atau jam. Atur ulang secara sadar dan simpan untuk besok.
- Scanner menampilkan ringkasan jadwal jika tersedia. Server menentukan waktu resmi, tanggal WIB, dan jadwal yang berlaku saat scan diterima; waktu tangkap lokal tidak dipercaya sebagai waktu absensi resmi.

## 3. Aturan absensi
- Saat aturan aktif: hari nonaktif/libur tidak menerima scan baru. Admin dapat mencatat pengecualian melalui Koreksi absensi dengan alasan yang jelas.
- Jika Batasi scan aktif: masuk mulai jam buka dan harus sebelum jam pulang; scan pulang diterima mulai jam pulang sampai pergantian hari WIB. Tidak ada shift lintas tanggal. Jika tidak dicentang, pada hari aktif jam menentukan terlambat saja, bukan pembatasan scan.
- Contoh 07:00 dengan toleransi 5 menit: sampai 07:05:59 Hadir; mulai 07:06 Terlambat. Jadwal diterapkan per jenis/kelas, bukan berdasarkan pilihan frontend.
- QR lama, perangkat, status, WhatsApp, ringkasan, dan idempotensi tetap. Replay hasil yang sudah tercatat tidak dianggap pencatatan baru. Perubahan jadwal tidak mengubah riwayat; koreksi jam masuk yang sengaja diubah menggunakan aturan yang berlaku pada tanggal catatan, jika tersedia.
- Antrean offline masih mengikuti kebijakan v0.6.0 (jam server saat diterima, maksimal hari yang sama). Bila scan gagal karena di luar jadwal atau libur, admin perlu memeriksa catatan dan melakukan koreksi jika ada alasan sah.

## 4. Belum tercatat
- Khusus admin sekolah / Super Admin pada workspace sekolah.
- Menampilkan hari ini: profil aktif yang belum punya catatan kehadiran atau administratif, tidak memasukkan yang dijadwalkan libur jika aturan aktif. Data merupakan kondisi roster saat ini, bukan daftar historis. Filter nama, ID, kelas dan kelompok, 50 profil per halaman.
- Lewat batas masuk berarti jam server telah melewati batas toleransi. Belum tercatat **bukan otomatis Alpa**.
- Klik Catat status → Izin / Sakit / Dispensasi / Alpa (Alpa tersedia setelah lewat batas masuk) → masukkan alasan minimal 5 karakter dan konfirmasi. Server memeriksa catatan masih kosong; jika scan sudah masuk, status tidak menimpa. Koreksi manual biasa tetap tersedia.
- Tidak ada akses pengajuan mandiri siswa/orang tua atau unggah surat pada versi ini karena role tersebut belum didukung oleh backend. Status dikelola administrator; jangan mencatat rincian medis sensitif yang tidak diperlukan.
- Rekap dan dashboard memakai agregasi yang sama. Admin meninjau catatan ketidakhadiran; tidak ada pembuatan Alpa otomatis.

## 5. Validasi sebelum operasional
- Jalankan migrasi di project uji/staging terlebih dahulu. Tes login dan hak akses; admin, operator, kepala sekolah, Super Admin. Buat jadwal uji untuk besok, tes saat berlaku, cek scan yang sesuai jadwal, keterlambatan, pemindaian ulang, hari libur, kelas khusus, dan status manual. Periksa rekap serta audit.
- Pengujian pengembangan memakai PostgreSQL lokal (PGlite) dengan skema core & superadmin HadirYuk dan fixture akun/perangkat/QR; browser menggunakan API simulasi. Tidak terhubung ke database produksi. Tidak ada jaminan konfigurasi produksi dengan perubahan SQL kustom cocok; preflight akan menolak bila fungsi lama berbeda.
- Build Vite dapat memperingatkan ukuran chunk Admin (modul PDF/XLSX) yang sudah ada. Jadwal dan daftar belum tercatat dimuat terpisah sesuai kebutuhan.
