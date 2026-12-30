# HadirYuk v0.8.1 — Stability & Deployment Recovery

## Tujuan
Hotfix berdasarkan v0.8.0 dan patch konfigurasi Vercel. Tidak menambah portal baru atau mengubah absensi, data, role, QR, SQL, atau Edge Function. Patch ini tidak menjamin bahwa error deployment produksi tertentu sudah teratasi karena Build Logs repository aktual belum tersedia.

## Cara instalasi
1. Cadangkan repository (branch cadangan atau ZIP sebelum update).
2. Ekstrak patch v0.8.1 dan unggah file sesuai path yang sama ke root repository. Timpa file lama. Jangan unggah folder ZIP sebagai subfolder. Pastikan .github/workflows/verify.yml ikut ditimpa jika memakai GitHub Actions.
3. Commit perubahan dan deploy commit terbaru di Vercel. Framework Vite, Node 24.x, Install Command npm ci --include=dev, Build Command npm run build, Output Directory dist; root direktori yang memuat package.json. Tidak perlu mengubah pengaturan yang benar.
4. Bila redeploy, jangan gunakan cache build lama pada percobaan pertama. Tunggu status Ready.
5. Buka HadirYuk, perbarui ketika pemberitahuan tersedia setelah formulir disimpan atau antrean tersinkron. Cek versi 0.8.1.
6. Supabase: tidak ada SQL baru. Jika laporan v0.8.0 belum dipasang backend-nya, fitur itu tetap memakai fallback rekap dasar hingga migrasi reporting v0.8.0 berhasil.

## Diagnosis
- Build Logs [HADIRYUK PREFLIGHT] File belum lengkap...: unggah file persis sesuai path yang tercantum. Jangan mengubah TypeScript atau mematikan validasi untuk memaksa build. Jika error terjadi sebelum preflight (misalnya npm ci), kirim bagian pertama error.
- VITE_SUPABASE_URL: URL utama proyek Supabase, misalnya https://PROJECT_REF.supabase.co, bukan link Dashboard atau /rest/v1. Jangan menambahkan query atau kredensial.
- VITE_SUPABASE_PUBLISHABLE_KEY: publishable key sb_publishable_... atau legacy anon JWT; **jangan pernah** service_role, secret key, token login, atau key admin. Jika key sensitif telah terlanjur dikirim ke frontend/commit, perlakukan sebagai terekspos dan lakukan rotasi sesuai panduan Supabase. Hubungi administrator sebelum mengubah key produksi. URL dan key yang hilang hanya menampilkan halaman konfigurasi; key tidak valid/privileged atau URL kredensial menyebabkan preflight berhenti tanpa menuliskan nilainya.
- VITE_HY_RECOVERY_ENABLED=false bila SMTP belum tersedia.
- Jika layar memuat lebih dari 12 detik atau aset gagal, gunakan tombol muat ulang. Setelah 15 detik sesi yang belum terkonfirmasi mendapat layar coba lagi, bukan akses dashboard. Browser yang memblokir sessionStorage masih dapat login sementara (masuk ulang saat halaman direload). Tidak menghapus antrean IndexedDB atau data server.
- Jika PWA lama masih terbuka, selesaikan pekerjaan dan muat ulang lewat pemberitahuan update. Jangan hapus situs/cache/storage secara membabi buta; antrean lokal yang belum disinkronkan bisa hilang.
- Peringatan ukuran chunk XLSX/PDF pada Vite bukan kegagalan build.

## Uji sebelum operasional
Gunakan deployment Preview bila ada. Login Super Admin dan Admin sekolah, cek data, scanner, jadwal, rekap, ekspor, dan sinkronisasi sebelum dipakai harian. Pengujian pengembangan menggunakan source rekonstruksi, Node 24 dan API simulasi; bukan akun atau data sekolah produksi.

Perintah lokal: npm ci --include=dev, npm test, npm run preflight, npm run build.

## Hasil QA
- 140 unit test lulus.
- Browser Chromium: 320, 375, 1440 px dalam kondisi tanpa konfigurasi dan konfigurasi simulasi; login admin simulasi pada 375 px; fallback ketika file JavaScript gagal; sessionStorage yang diblokir masih menampilkan login.
- Build TypeScript dan Vite serta pembuatan manifest service worker berhasil pada konfigurasi kosong dan konfigurasi simulasi.
- Build Logs produksi/akses repository aktual belum tersedia. Tidak ada perubahan pada database produksi.
