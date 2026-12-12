# HadirYuk v0.4.2 — Super Admin

## Upgrade dari v0.4.1 (Supabase + Vercel)
1. Backup source dan database. Uji dahulu di staging; jangan menggunakan data asli sebelum uji RLS berhasil.
2. Supabase SQL Editor: jalankan isi `supabase/migrations/202612120003_superadmin.sql` (SQL 01 di luar ZIP juga tersedia). Jangan ulang core atau WhatsApp SQL. Migrasi hanya menambah `hy_superadmins`, policy SELECT global untuk `hy_users`, helper otorisasi dan RPC global; 16 tabel lama dan data/QR tetap.
3. Supabase Authentication > Users: pilih akun email yang sudah dibuat dan dikonfirmasi. Buat akun khusus jika diperlukan. Pada `supabase/setup/05-superadmin.sql`, ganti `GANTI_EMAIL_SUPERADMIN` dengan email persis akun tersebut. Jalankan di SQL Editor. Akun ini tidak membutuhkan `hy_users`, `hy_members` atau `hy_schools`. Jika sebelumnya memiliki role sekolah, data itu tidak dihapus.
4. Upload isi patch ke repository `otibsubagja9-pro/HadirYuk` (branch main) dengan path yang sama. File UI: `src/main.tsx`, `src/data.ts`, `src/Admin.tsx`, `src/Health.tsx`, `src/SuperAdmin.tsx` (baru), `src/styles.css`, `public/sw.js`, `package.json`. Tambahkan juga SQL migrasi, setup, docs dan tests ke GitHub agar source terdokumentasi. Tidak perlu ubah Environment Variables.
5. Pastikan deployment Vercel commit terbaru Ready; gunakan alamat deployment baru. Tutup tab HadirYuk lain. DevTools > Application > Service Workers > Unregister. Cache Storage: hapus cache `hadiryuk-shell-0.4.0`/`0.4.1` bila ada. Ctrl+Shift+R. Jangan hapus IndexedDB atau Site Data seluruhnya karena antrean scan bisa hilang.
6. Login dengan akun Super Admin. Dashboard global dapat digunakan tanpa sekolah; tambahkan sekolah jika kosong. Pilih Buka sekolah untuk menu data sekolah; klik Dashboard global untuk pindah. Gunakan Kelola akun untuk memetakan akun Auth yang terkonfirmasi ke sekolah dan role. Jika akun sudah terikat sekolah lain, operasi ditolak, tidak dipindah otomatis.

## Hak akses dan batasan
- `hy_superadmins` tidak memiliki school_id; hanya operator SQL tepercaya dapat menambah/mencabut role global. Browser hanya membaca baris sendiri. RLS dan RPC memeriksa role aktif; cache UI dapat membutuhkan hingga 30 detik untuk memperbarui indikator, tetapi permintaan baru ke backend diperiksa di server.
- Super Admin dapat membuka semua sekolah dan menjalankan administrasi yang tersedia, termasuk laporan, koreksi dan pengelolaan kartu; detail data tetap dipilih per sekolah, bukan satu tabel global. Dashboard agregat global dimuat on demand. Credential hash internal dan raw event idempotency tetap bukan tabel yang dapat dibaca frontend.
- Admin/principal/operator sekolah tetap dibatasi role sebelumnya. Super Admin bukan grant scanner, scanner memerlukan keanggotaan lokal dan perangkat terotorisasi. Untuk mengotorisasi perangkat, gunakan UID operator/admin sekolah, bukan UID akun global.
- Pembuatan email/password Auth tetap dilakukan di Supabase Dashboard; panel global menetapkan role untuk akun yang sudah ada, tidak membuat akun Auth baru.
- Tidak ada penghapusan sekolah, penggabungan tenant, perubahan backend WhatsApp, atau modul Parent Portal/Smart Pickup pada versi ini. Jangan memberikan akun global kepada operator biasa. Aktifkan MFA untuk administrator sebelum produksi (UI alur MFA belum tersedia).
- Cabut secret key Supabase lama yang terekspos sebelumnya. Jangan masukkan service_role atau secret key ke Vercel VITE_ atau GitHub.

## Verifikasi
Jalankan `npm test`, `npm run build`. Jalankan `supabase/tests/superadmin-smoke.sql` HANYA di staging menggunakan 2 akun dummy terkonfirmasi tanpa role, ikuti komentar file. Uji akses sekolah A/B, penolakan privilege escalation, role dicabut, dan login biasa. Jika terjadi error SQL, hentikan, rollback transaksi yang gagal, jangan mengulang SQL core.

Pengujian lokal saat paket dibuat: 36/36 Node tests (model dan kontrak statis), pemeriksaan sintaks TypeScript/TSX dan JavaScript service worker. Full build belum dilakukan (DNS registry npm gagal); PostgreSQL/RLS runtime dan deployment Vercel belum diuji. Uji scanner dan WhatsApp yang sudah ada setelah update. Jangan menganggap pemeriksaan kontrak sebagai uji RLS nyata.

## Cabut role Super Admin
Sebagai pengelola project di SQL Editor: `UPDATE public.hy_superadmins SET active=false WHERE id='UID_AKUN';` (ganti UID). Hak global dicabut untuk permintaan backend berikutnya. Jika akun juga memiliki role sekolah sebelumnya, hak sekolah yang sah tetap berlaku; cabut keanggotaan tersebut terpisah apabila perlu. Jangan menghapus tabel lama.
