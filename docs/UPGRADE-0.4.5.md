# HadirYuk 0.4.5 — Professional Workspace & User Administration

Dasar paket: v0.4.0 + patch v0.4.1, v0.4.2, v0.4.3, v0.4.4. Tidak membaca atau mengubah repository live maupun project Supabase. Backend WhatsApp, QR, data master, laporan, koreksi, tahun ajaran, serta IndexedDB tetap memakai implementasi sebelumnya.

## Langkah pemasangan

1. Backup repository dan database. Pastikan migrasi 0.4.2 serta akun Super Admin lama berhasil.
2. Supabase SQL Editor: jalankan `HadirYuk-v0.4.5-Backend.sql` (gabungan migrasi 0.4.4 dan status 0.4.5, satu transaksi). Jangan masukkan kode TypeScript. Jika menggunakan CLI migration, ikuti file migrasi berurutan sesuai riwayat, jangan menjalankan dua jalur sekaligus. Tidak ada DROP TABLE, penghapusan data, atau perubahan QR. Jika gagal, hentikan dan kirim pesan SQL.
3. Supabase Edge Functions: buka fungsi `user-admin` yang sudah ada (atau buat jika belum ada), ganti seluruh `index.ts` dengan `HadirYuk-v0.4.5-user-admin.ts`, deploy. Verify JWT legacy gateway OFF hanya untuk implementasi ini: kode memanggil getUser dengan token pengguna, SQL memeriksa Super Admin aktif dan AAL2 sebelum operasi tulis, pembatasan 10 percobaan per 10 menit. Jangan menghilangkan validasi ini. Secrets: baca default key JSON `SUPABASE_PUBLISHABLE_KEYS`/`SUPABASE_SECRET_KEYS`, atau legacy `SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY`, atau override server-only `HY_USER_ADMIN_PUBLIC`/`HY_USER_ADMIN_SECRET`. Jangan menaruh secret di Vercel frontend, GitHub atau chat. Cabut key lama yang terekspos; jika override memakai key lama, hapus override atau ganti dengan key valid di Edge Function Secrets. Tidak perlu mengubah URL/publishable key Vercel.
4. Upload patch sesuai direktori ke branch main (atau gunakan paket lengkap jika versi file tercampur). Vercel: Vite, root sesuai package.json, build npm run build, output dist. Pastikan Ready. Gunakan domain deployment terbaru. Tutup tab lama, hard reload. Jika masih memakai SW lama, unregister service worker dan hapus hanya cache hadiryuk-shell versi lama, bukan IndexedDB atau seluruh site data.
5. Login Super Admin. Menu Keamanan > Periksa backend. Status yang diharapkan: Edge Function 0.4.5 merespons, sesi dan akses global diterima, RPC keamanan tersedia. Pemeriksaan ini tidak membuat akun dan tidak menguji Auth Admin createUser secara langsung; validasi key hanya keberadaan konfigurasi, bukan keberhasilan seluruh operasi.
6. Menu Keamanan > aktifkan Authenticator bila belum didaftarkan; scan QR di aplikasi authenticator, masukkan enam digit. Jika sudah pernah didaftarkan, masukkan kode faktor lama. Periksa ulang sesi jika perlu. Jangan bagikan QR maupun kode.
7. Menu Pengguna > Tambah pengguna. Isi nama, email, role, pilih sekolah untuk role sekolah, buat password acak atau isi sendiri, salin secara privat, konfirmasi identitas pemilik email, klik Buat akun. Super Admin tidak memerlukan sekolah. Akses akun lama tersedia terpisah. Pembuatan akun hanya oleh Super Admin; Admin sekolah tidak dapat membuat Super Admin. Role guru/orang tua/siswa belum tersedia. Daftar pengguna menampilkan keanggotaan per sekolah, bukan direktori global Auth. Reset password dan pengelolaan pencabutan Super Admin belum tersedia.

## Penanganan kegagalan

- 401: logout/login. Jika Invalid JWT sebelum handler berjalan, periksa Verify JWT legacy pada fungsi user-admin.
- 403 / 42501: periksa MFA AAL2 dan status Super Admin. Jangan matikan MFA.
- 404: deploy user-admin dengan nama yang sama.
- 503 / CONFIG_MISSING: periksa secret runtime; jangan masukkan secret ke frontend.
- 503 / PGRST202: jalankan SQL migrasi yang benar, tunggu schema cache diperbarui.
- 409: email ganda atau pemetaan akses belum terkonfirmasi. Periksa daftar Auth dan role sebelum mengulang. Akun tanpa pemetaan tidak memperoleh hak akses. Untuk akun sekolah yang sudah terbuat, gunakan Atur akses akun lama setelah memeriksa identitas. Super Admin yang belum terpetakan harus ditangani oleh pemilik project melalui SQL bootstrap terverifikasi.
- 429: batas percobaan, tunggu 10 menit.
- Pesan error tampil dekat formulir. Jika masih gagal, kirim pesan error/kode saja, bukan token, password, secret, atau QR MFA.

## Uji dan batasan

50 unit/contract test lulus (termasuk simulasi Edge Function modern keys, health read-only, penolakan akses dan error code). 16 layout fixture Chromium pada 8 ukuran layar lulus; HTML representatif, bukan React live. Pemeriksaan sintaks TypeScript/TSX menggunakan transpileModule, bukan type checking penuh. npm registry tidak dapat dijangkau; build Vercel, PostgreSQL, Supabase Auth/MFA/Edge runtime, Safari dan Android fisik belum diuji. Jangan gunakan data asli sebelum pengujian staging, termasuk akses dengan token operator, anon dan MFA belum aktif, serta isolasi antar sekolah. Tidak ada klaim kebal hacking.
