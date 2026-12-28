# HadirYuk 0.5.0 — Pusat Akun, Keamanan & Kinerja

Patch ini dibuat dari full source 0.4.5 dengan patch 0.4.6 sampai 0.4.10 di-overlay berurutan.
Ini bukan full source. Jangan hapus file yang belum berubah.

## 1. Pasang di GitHub / Vercel

1. Backup / buat commit sebelum update.
2. Ekstrak ZIP. Salin semua file dari ZIP ke root repo HadirYuk sesuai path. Timpa file yang sama; jangan upload ZIP sebagai satu file.
3. Commit ke branch deployment Vercel. Vercel akan membangun ulang bila terhubung dengan GitHub. Jika tidak, redeploy dari Vercel.
4. Pastikan environment yang sudah dipakai tetap ada: VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY. Nilai public/publishable key boleh ada di frontend; service role/secret tidak boleh.
5. Buka HadirYuk. Jika PWA menampilkan “Versi baru tersedia”, simpan pekerjaan dan klik Perbarui. Versi baru 0.5.0 terlihat pada sidebar/login.

Tidak ada SQL yang harus di-run untuk patch ini. Tidak ada perubahan RLS, tabel, RPC, Edge Function user-admin maupun WhatsApp. Pastikan patch backend sebelumnya sudah terpasang (SQL 0.4.5 termasuk provision status dan user-admin 0.4.7). Jangan menjalankan ulang SQL awal atau menghapus data.

## 2. Pusat akun

Menu Akun saya tersedia di Super Admin, Admin sekolah, Kepala sekolah, Operator, dan workspace sekolah yang dibuka Super Admin. Tombol akun (ikon orang) juga ada di header.
- Edit nama lengkap (metadata tampilan full_name, bukan role atau school ID).
- Lihat email terverifikasi, role dan lingkup akses.
- Email ditampilkan read-only. Perubahan email/hak akses tetap melalui administrator.
- Dalam daftar keanggotaan Super Admin, klik Edit akses untuk mengubah role/status dengan email dan sekolah dikunci di formulir. Penonaktifan memerlukan konfirmasi eksplisit, tetapi tidak menghapus Auth user. Akses lama/role tetap dibatasi RPC dan MFA.
- Fitur perubahan kata sandi memakai kode email yang dimiliki pengguna, bukan pengaturan password orang lain oleh admin. Authenticator yang sudah terverifikasi pada akun juga diminta di alur ini.
- Modul scanner/administrasi di-load saat dibuka. PWA tetap mempersiapkan cache shell lengkap di background untuk offline. Tidak ada penghapusan antrean absensi.

## 3. Aktifkan fitur pemulihan password (opsional, setelah email siap)

Fitur sengaja nonaktif secara default agar tidak memberi tautan yang belum bisa bekerja. Profil tetap berfungsi tanpa pengaturan tambahan.

### Supabase

1. Pastikan Authentication > Providers > Email enabled, login email-password dan confirm email sesuai kebijakan proyek. Jangan aktifkan public sign-up bila sekolah hanya membuat akun melalui administrator.
2. Settings Authentication / Email > SMTP: gunakan custom SMTP dari penyedia email yang sah serta alamat pengirim yang terverifikasi. Default hosted SMTP Supabase dibatasi untuk pengujian (antara lain penerima tim proyek dan rate limit). Untuk email siswa/guru yang bukan anggota tim project, siapkan custom SMTP.
3. Di Authentication > Email Templates (atau Authentication > Emails > Templates), buka template **Reset password**. Simpan salinan template lama terlebih dahulu. Isi:
   - Subject: Kode pemulihan kata sandi HadirYuk
   - Body HTML: salin seluruh isi supabase/templates/recovery-otp.html.
   - Template harus menggunakan **{{ .Token }}** untuk OTP 6 digit, bukan hanya ConfirmationURL. Aplikasi ini tidak memproses tautan recovery dalam URL.
   - Bila proyek dipakai aplikasi lain yang mengandalkan link recovery, konsultasikan dulu sebelum mengubah template global.
4. Di Authentication > URL Configuration, pertahankan Site URL domain deployment HadirYuk. Alur OTP tidak menambahkan redirect wildcard.
5. Password security: atur minimal 12 karakter dan kombinasi huruf besar + kecil, angka, simbol bila tersedia; pertahankan Secure password change dan security notifications. Uji kode email, masa berlaku OTP (misalnya 10–15 menit bila sesuai kebutuhan) serta rate limit secara bertahap. Jangan melonggarkan MFA/RLS. Jika project mengaktifkan CAPTCHA Auth yang memerlukan token, flow patch ini belum mendukung CAPTCHA tersebut; jangan menonaktifkan kontrol keamanan demi fitur ini, biarkan recovery nonaktif sampai integrasi CAPTCHA disiapkan.

### Vercel

Project HadirYuk > Settings > Environment Variables:

    VITE_HY_RECOVERY_ENABLED=true

Pilih Production (juga Preview hanya jika diperlukan). Simpan dan redeploy, karena Vite membaca env pada build. Untuk kembali ke alur lama, ubah ke false (atau hapus) lalu redeploy. Flag ini hanya menampilkan/menyembunyikan fitur frontend, bukan mematikan endpoint recovery Supabase Auth.

### Uji dengan akun staging terlebih dahulu

1. Keluar; klik Lupa kata sandi?; masukkan email akun test.
2. Salin kode 6 digit dari email (tidak perlu klik link). Pastikan kode yang salah ditolak. Untuk akun dengan TOTP terverifikasi, masukkan kode Authenticator setelah OTP email.
3. Masukkan kata sandi baru 12 karakter atau lebih, maksimum 72 byte, huruf besar/kecil, angka, simbol. Konfirmasi sama; klik Simpan kata sandi.
4. Login ulang dengan kata sandi baru. Cek bahwa role tetap sama. Pastikan akun sekolah lain tidak dapat mengakses data test.
5. Coba Ganti kata sandi dari Akun saya. Email sudah dikunci dan identitas uid diverifikasi; setelah berhasil sesi utama ditutup.
6. Uji Super Admin: buat akun role operator dan superadmin (global tanpa school ID) dari lingkungan uji; cek MFA, health, status RPC, dan akses yang benar. Jika backend menolak, baca pesan/Edge Function log, jangan mengulang pembuatan tanpa memeriksa Authentication.

## 4. Keamanan dan batasan

- OTP dikirim/divalidasi oleh Supabase Auth. Recovery menggunakan client Auth terpisah, memori saja, bukan sesi dashboard; kode/password tidak disimpan di localStorage/sessionStorage oleh flow ini. Auth SDK menggunakan publishable key.
- App memeriksa identitas & faktor MFA sebelum mengganti kata sandi melalui Auth. TOTP terverifikasi diminta; faktor lain yang tidak didukung halaman ini akan ditolak pada flow ini. RLS, role, service role, dan keamanan server tetap menjadi sumber otorisasi. Pemeriksaan MFA di halaman recovery adalah kontrol alur UI, bukan jaminan bahwa endpoint Auth tidak dapat dipanggil langsung. UI bukan pengganti kebijakan Auth dan rate limiting. Tidak ada sistem yang kebal dari hacking.
- Setelah password berhasil berubah, meminta global sign-out agar refresh session ditutup; access token yang sudah diterbitkan dapat tetap valid sampai expire. Jika pengakhiran sesi gagal, flow menampilkan peringatan (tidak mengulangi perubahan password).
- Email yang dikirim, reset sebenarnya, konfigurasi Supabase deployment dan Vercel production harus diuji oleh pemilik project. Tidak ada akses production dari proses pembuatan patch.
- Jika penggantian password untuk akun lain dibutuhkan, gunakan mekanisme resmi Supabase sesuai kewenangan (bukan mengirim secret key ke browser). Untuk akun yang kehilangan email atau Authenticator, gunakan prosedur pemulihan identitas admin yang sesuai; jangan hapus MFA secara otomatis.

Referensi:
- https://supabase.com/docs/guides/auth/auth-email-templates
- https://supabase.com/docs/guides/auth/password-security
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail

## 5. Hasil verifikasi paket

- 89/89 pengujian Node lulus (termasuk kontrak lama, policy password, OTP, penolakan mismatch identitas, MFA, dan PWA).
- TypeScript noEmit, Vite production build, dan generator manifest service worker berhasil.
- JS entry build baru sekitar 422 kB (120 kB gzip) dibanding build 1,754 kB (528 kB gzip) sebelum modul berat dipisahkan. Modul administrasi sekitar 905 kB, masih memberi peringatan ukuran chunk Vite; modul itu tidak dimuat pada login.
- Browser Chromium dengan server/API simulasi: 20 kombinasi empat role × lebar 320, 375, 768, 1024, 1440 px. Login, buka akun, edit nama, akses sidebar, dan cek tidak ada overflow horizontal. Penggantian password diuji pada 320 dan 1440 px untuk tiap role. Uji tambahan recovery sebelum login, target edit anggota yang terkunci dan konfirmasi deaktivasi lulus.
- Browser QA memblokir service worker untuk menguji UI tanpa cache lama; service worker diverifikasi lewat tes otomatis dan build, bukan perangkat iOS/Android fisik.
- Tidak diuji terhadap Auth/SMTP Supabase produksi. Uji staging diperlukan sebelum membuka pemulihan password untuk pengguna sekolah.
