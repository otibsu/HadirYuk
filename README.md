# Deployment terbaru — HadirYuk 0.8.2

**Gunakan GitHub Actions untuk GitHub Pages, bukan Deploy from a branch.**
Lihat [Panduan upgrade GitHub Pages](docs/UPGRADE-0.8.2-GITHUB-PAGES.md).
Untuk Vercel, output tetap `dist` dengan `npm run build` dan base root.
Bagian dokumentasi lama di bawah ini adalah referensi historis; versi Node, cara
install dan hosting pada panduan terbaru lebih diutamakan.

# HadirYuk v0.4.0 — Supabase Edition
**Hadir Lebih Mudah, Orang Tua Lebih Tenang.**

Migrasi source dari HadirYuk v0.3.1. Supabase menjadi satu-satunya backend runtime: PostgreSQL, Auth, RPC, RLS, Realtime, Edge Functions opsional. React/TypeScript/Vite, QR, PDF, Excel, IndexedDB, dan PWA dipertahankan dari versi sebelumnya. GitHub untuk source; Netlify untuk frontend HTTPS (bukan Firebase Hosting). Tidak memerlukan Firebase Blaze, Firebase API key, atau App Check lama.

**Status: kandidat migrasi, bukan production release.** Unit/contract tests lokal berhasil; SQL, RLS, build penuh, kamera, pengiriman Meta, concurrency dan deployment belum diuji di project nyata. Jangan masukkan data siswa asli sampai staging dan pemeriksaan keamanan lulus.

## Mulai (tanpa terminal untuk database)
1. Buat project baru di https://supabase.com/dashboard. Pilih region terdekat yang tersedia. Gunakan Free untuk staging; periksa risiko project dijeda saat libur. Simpan password DB sendiri.
2. SQL Editor → New query. Tempel seluruh `supabase/migrations/202612120001_core.sql` → Run. Pada query baru, jalankan `202612120002_whatsapp.sql` (menyiapkan RPC notifikasi; tidak mengaktifkan pengiriman). Jalankan sekali, berurutan, pada project kosong; jangan jalankan `supabase db push` lagi pada project yang SQL-nya sudah dijalankan manual tanpa merekonsiliasi migration history.
3. Authentication → Users → Add user → Create user, gunakan email dan password Anda; pastikan email confirmed sesuai opsi dashboard. Nonaktifkan public signups di pengaturan Auth; aplikasi hanya menggunakan akun yang diotorisasi. Jangan simpan password di repository.
4. SQL Editor: buka `supabase/setup/02-admin.sql`, ganti `GANTI_EMAIL_ADMIN` dengan email Auth dan `GANTI_NAMA_SEKOLAH` dengan nama sekolah. Jalankan. School ID bawaan `sekolah-001`; tahun 2026/2027, batas 07:00, WhatsApp nonaktif. Untuk operator/kepala sekolah gunakan `03-user.sql` setelah membuat akun Auth terpisah. Satu akun dipetakan ke satu sekolah di UI saat ini; tenant berbeda dapat dibuat oleh pemilik project.
5. Dari Connect atau Project Settings → API Keys, ambil Project URL dan publishable key (`sb_publishable_...`, atau legacy anon key). Jangan gunakan secret/service_role pada frontend. `.env.example` menunjukkan nama variabel.
6. Backup repository lama (`ictcikpus/hadiryuk`) dalam branch/tag, lalu ganti isi tree kerja dengan isi paket ini. Pertahankan `.git`, hapus file Firebase lama dan workflow yang sudah usang dari working tree. Jangan upload ZIP mentah, `.env.local`, data siswa, atau export database. Upload folder `.github`, `src`, `public`, `supabase`, `scripts`, `tests`, file root dan `docs`. Jangan force push.
7. Netlify → Add new project → Import an existing project → GitHub → `ictcikpus/hadiryuk`. Pilih branch baru untuk staging. Build command `npm run build`, publish directory `dist`, base directory kosong/root. Di environment variables, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`, scope build. Deploy. `netlify.toml` sudah menyediakan build config Node 22. URL HTTPS ditentukan Netlify; tidak perlu mengaktifkan GitHub Pages. Jika sudah punya hosting static HTTPS lain, bisa upload hasil build `dist` ke root domain.
8. Di Supabase Auth URL Configuration, set Site URL ke URL hosting sebenarnya. GitHub Settings → Secrets and variables → Actions → Variables: tambahkan dua variabel publik di atas untuk build CI; workflow memeriksa source, bukan deploy database. Setelah staging lulus, sambungkan branch production ke hosting dan review sebelum push.
9. Login admin → Kesiapan sistem → Uji koneksi backend. Tambah kelas, profil dummy, lalu Pengaturan → perangkat `gerbang-01` dengan UID admin/operator dari Supabase Auth. Cetak QR dan scan masuk/pulang; uji scan ulang dan laporan. Gunakan HTTPS agar kamera diizinkan. Tidak ada akun default.

## Build lokal
```sh
# Node.js 22 LTS
npm install
# copy .env.example to .env.local, fill actual URL and publishable key
npm test
npm run build
npm run dev
```
`npm install` membutuhkan npm registry dan CDN SheetJS. Lockfile belum tersedia; setelah install dan audit berhasil, commit `package-lock.json` dan gunakan `npm ci`. Jika env belum diisi, login menampilkan konfigurasi belum lengkap.

## Backend dan keamanan
- `hy_action` adalah RPC allowlist untuk 11 operasi lama. RLS dan grant membatasi SELECT; client tidak punya INSERT/UPDATE/DELETE tabel. Semua mutasi memeriksa Auth UID, role dan sekolah, lalu mengunci baris sekolah dalam transaksi. Operator hanya scan pada perangkat miliknya; principal membaca laporan. Private helper tidak diekspos via Data API. Jangan tambahkan schema `hy_private` ke exposed schemas.
- `hy_people` identitas stabil, `hy_credentials` hash QR, `hy_attendance` unique (school_id, personId, date). `hy_events` idempotency. `hy_daily` diperbarui trigger delta. Snapshot kelas & tahun historis dipertahankan ketika koreksi/migrasi.
- Realtime Postgres Changes pada tabel ringkasan/administrasi, dengan RLS dan fallback refresh 30 detik. Tidak menyiarkan QR, foto atau absensi individu. Bukan Presence; `lastSeen` menandai scan sah terakhir, bukan status online perangkat.
- Foto JPEG terkompresi disimpan sebagai base64 pada tabel privat admin, bukan Supabase Storage. SQL membatasi ukuran dan marker JPEG; dimensi 360x450 diterapkan frontend, belum diverifikasi server dengan decoder. Untuk skala besar migrasikan ke private bucket.
- IndexedDB baru untuk Supabase agar antrean lama tidak salah dikirim lintas backend. Selesaikan/review antrean Firebase dahulu. Waktu server otoritatif; scan lintas hari ditolak untuk koreksi manual. Offline hanya untuk sesi aplikasi yang sudah dimuat; belum menjamin cold start offline penuh.
- Serialisasi per sekolah dipilih untuk konsistensi. Belum ada benchmark untuk banyak scanner. Tidak ada jaminan latensi. RLS audit, rate limiting, CAPTCHA/Auth MFA, session policy, backup dan restore wajib ditinjau sebelum production.

## Migrasi data lama
Jika database Firebase masih kosong, mulai baru. Jika berisi data, ikuti `docs/MIGRASI-DATA.md`. Jangan menghapus project lama, jangan menjalankan dua backend untuk absensi bersamaan, dan jangan mengekspor data ke GitHub. Tidak ada migrasi data nyata yang dilakukan oleh pembuat paket. Auth baru memiliki UID baru; perangkat dan akun perlu diotorisasi ulang. QR lama bisa dipertahankan jika nilai token aslinya diimpor dengan benar.

## WhatsApp opsional
Default nonaktif. Core absensi tidak membutuhkan Edge Functions. Baca `docs/WHATSAPP.md` untuk secret, worker, webhook, cron, pengujian dan batasan. Jangan aktifkan pengiriman sebelum provider, template dan persetujuan teruji.

## Pengujian
`npm test` menjalankan 29 unit/contract checks lokal: sebagian merupakan model logika JS warisan dan sebagian pemeriksaan struktur SQL, bukan eksekusi PostgreSQL. `supabase/tests/staging-smoke.sql` menguji RLS, penolakan tulis langsung, QR stabil, duplikasi, masuk/pulang, ringkasan pada staging dengan dua akun dummy. Belum dijalankan. Uji perangkat bersamaan, role, foto, data historis, backup dan WA nyata sebelum produksi. Lihat `docs/STATUS.md`.
