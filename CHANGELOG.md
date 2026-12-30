# 0.8.2 — GitHub Pages Compatibility

- Workflow GitHub Actions resmi: compile TypeScript/Vite, uji, upload dist dan deploy Pages.
- Base path otomatis sesuai repository; logo, manifest, aset lazy-loaded, reload dan scope service worker mengikuti path.
- Cache PWA terisolasi per scope; antrean absensi lokal tidak dihapus.
- Build Pages memerlukan konfigurasi publik Supabase; SMTP tetap opsional. Tidak ada perubahan SQL/Edge Function.
- Vercel tetap menggunakan base root secara default.

# 0.8.1 — Stability & Deployment Recovery

- Preflight build memeriksa kelengkapan path frontend, case filename, versi lockfile, dan konfigurasi publik Supabase.
- Halaman awal tetap menampilkan pesan pemulihan apabila aset JavaScript gagal dimuat; error boundary root dan batas tunggu autentikasi tersedia.
- Validasi konfigurasi tanpa menampilkan nilai key; memblokir key rahasia yang terdeteksi pada build. Storage sesi yang diblokir memakai sesi sementara.
- Service worker memulihkan aset hash lama dari satu shell sebelumnya, menolak HTML sebagai aset JavaScript/CSS, dan mempertahankan antrean absensi. Header HTML dan service worker mencegah HTTP cache lama.
- Build Vercel dan GitHub Actions memakai Node 24, npm ci, dan lockfile yang sama. Tidak ada perubahan SQL, RLS, QR, atau fungsi backend.
- PWA v0.8.1.

# 0.8.0 — Smart Analytics & Reporting

- Menu Rekap kehadiran: tren harian, komposisi status, pemantauan keterlambatan/Alpa, rekap per kelas dan profil, catatan rinci.
- Filter periode maksimal 93 hari, jenis, kelas/jabatan dan nama/ID. Agregasi lengkap di server; catatan detail dipaginasi 100 baris.
- Unduhan XLSX multi-sheet dan PDF A4 landscape, dengan periode, filter, waktu data dan catatan kerahasiaan. Ekspor detail dibatasi 5.000 (Excel) dan 300 (PDF).
- Hari tanpa catatan tidak disamakan dengan Alpa; persentase hanya terhadap catatan status yang tercatat.
- RPC khusus admin/kepala sekolah dan Super Admin pada workspace sekolah, read-only. Rekap dasar masih tersedia jika migrasi belum diterapkan.
- PWA v0.8.0; tidak perlu SMTP, Edge Function, atau konfigurasi environment baru.

# 0.7.0 — Smart Schedule & Attendance Rules

- Menu Jadwal & kalender: jadwal tujuh hari per siswa, guru, karyawan; jadwal khusus kelas; toleransi, pembatasan scan dan hari libur.
- Aturan opt-in, efektif besok WIB; versi historis dipertahankan dan konflik perubahan ditolak.
- RPC absensi lama tetap kompatibel dan memvalidasi aturan di server; status dan QR lama tidak diubah.
- Menu Belum tercatat: daftar profil aktif hari ini yang belum punya catatan, mengikuti kalender/jadwal. Admin dapat mencatat izin, sakit, dispensasi, atau alpa secara eksplisit dengan alasan dan audit.
- Kepala sekolah/operator melihat jadwal (read-only), admin dan Super Admin pada workspace sekolah dapat mengubah.
- Satu SQL transaksi dengan pemeriksaan kompatibilitas fungsi hy_action. Tanpa SQL, fitur absensi lama tetap berjalan. Tidak perlu SMTP atau Edge Function baru.
- PWA v0.7.0.

# 0.6.0 — Smart Attendance & Scanner Workspace

- Stasiun scanner: perangkat aktif milik akun terdaftar dapat dipilih otomatis; input ID lama tetap tersedia tanpa migrasi.
- Masuk/pulang eksplisit, kontrol kamera/USB terpisah, umpan balik hasil di area pemindaian, mode kiosk responsif, riwayat sesi opsional.
- Ringkasan realtime/polling sekolah hari ini (masuk, pulang, terlambat) serta antrean lokal seluruh perangkat akun.
- Antrean IndexedDB atomik, input cepat berurutan, batas per akun/sekolah, deduplikasi lokal dan replay event ID server; gagal permanen dipisahkan untuk koreksi, kegagalan jaringan menunggu retry.
- Kamera QR resolusi moderat, penekanan pembacaan berulang untuk kartu yang tetap terlihat, cleanup kamera dan kontrol lampu jika didukung.
- Migrasi read-only baru hanya untuk daftar perangkat; tidak mengganti RPC pencatatan lama atau memperlonggar hak akses. Tidak memerlukan SMTP atau Edge Function baru.
- PWA v0.6.0.

# 0.5.1 — School Branding & ID Card Studio

- Logo dan tema sekolah; penyimpanan per sekolah dengan RPC admin, audit dan revisi konflik.
- Studio kartu Modern, Ceria, Formal; palet warna kustom, foto/kelas, tiga tipe kartu.
- Pratinjau contoh tanpa QR aktif atau profil terpilih; renderer yang sama untuk PDF.
- Cetak CR80 portrait A4 6/9 kartu, garis potong, QR valid yang sudah ada tidak berubah; profil nonaktif dilewati.
- Tab Pengaturan/Pratinjau pada HP, panel berdampingan pada desktop, logo sekolah di sidebar.
- Satu SQL aditif opsional untuk menyimpan desain lintas perangkat; tanpa perubahan kredensial, SMTP, Edge Function dan data lama. Mode sementara tetap bisa mencetak tanpa migrasi.

# 0.5.0 — Pusat akun, pemulihan password & performa

- Halaman Akun saya untuk semua role; nama profil, email dan hak akses yang jelas.
- Pemulihan kata sandi OTP email secara opsional dengan sesi Auth terisolasi, verifikasi identitas, aturan password dan MFA bila akun memiliki faktor TOTP terverifikasi.
- Penyuntingan langsung akses anggota dengan target dikunci pada UI serta konfirmasi penonaktifan.
- Modul scanner dan administrasi dimuat sesuai kebutuhan; fallback pemuatan modul yang jelas.
- Tampilan responsif, form yang mudah diakses, versi PWA 0.5.0.
- Tidak ada migrasi SQL atau redeploy Edge Function baru; pemulihan password memerlukan setup template/SMTP dan feature flag Vercel.

# 0.4.9 — Reliability & Interaction

- Pemeriksaan backend read-only dari formulir akun dan sebelum submit; indikator password dan fokus pesan error.
- Pemberitahuan offline dan update untuk seluruh role; konfirmasi sebelum reload.
- Manifest shell PWA dibuat dari aset hasil build; cache dibatasi pada aset statis; antrean lokal tetap.
- Tidak ada migrasi SQL atau perubahan Edge Function.

# 0.4.8 — Unified Workspace UI

- Shared responsive design, role-aware quick navigation, login password visibility and scanner feedback.
- Backend health accepts v0.4.7; no SQL or Edge Function changes.
- Versioned cache 0.4.8.

# Changelog
## 0.4.7 — Backend transport patch
- Edge Function user-admin: perluas daftar header CORS, respons OPTIONS 200 dan header versi diagnostik. Autentikasi, MFA, rate limit dan RPC tetap.
- Tidak ada migrasi SQL atau perubahan frontend. Versi frontend tetap 0.4.6.

## 0.4.6 — 2026-12-12
- Pembuatan akun: tombol lanjut aktif tanpa MFA, arahkan ke verifikasi di halaman yang sama, lalu konfirmasi simpan secara eksplisit.
- Periksa kembali AAL2 sebelum memanggil backend, pertahankan semua pemeriksaan server v0.4.5.
- Perbaiki tinggi dropdown, pesan validasi kata sandi, dan cache versi. Tidak ada migrasi SQL atau Edge Function baru.

## 0.4.0 — 2026-12-12
- Backend runtime berpindah dari Firebase ke Supabase PostgreSQL, Auth, RLS, Realtime, RPC.
- SQL migration, admin provisioning, legacy core importer, optional WhatsApp Edge Function, Netlify config dan GitHub CI.
- Pertahankan tampilan dan fitur v0.3.1, format HY1, skala kartu, antrean scanner baru yang dipisahkan.
- Tidak ada deployment/migrasi akun atau database nyata; lihat docs/STATUS.md.

## 0.4.2 — 2026-12-12
- Independent Super Admin role, global dashboard, school creation, school account mapping, server-side authorization and scoped school workspace.
- Additive migration and staging RLS test script. Preserves QR, existing tables and local queues.
- Retains v0.4.1 login and service-worker clone fixes, v0.4.0 Vercel icon type fix.

## 0.4.3 — Responsive UI/UX
- Sidebar scroll independen, drawer mobile dengan tombol tutup, Escape, focus trap dan pengembalian fokus; navigasi halaman kembali ke atas.
- Grid responsif, kontrol sentuh lebih besar, form dan toolbar membungkus, daftar data dalam format kartu pada HP, tabel preview Excel scroll horizontal.
- Navigasi cepat dashboard global; form profil dan pengelolaan akses lebih mudah dijangkau; kiosk dengan kontrol keluar tetap terlihat dan autofocus yang tidak menggeser layar.
- Cache shell 0.4.3; tidak ada migrasi database, perubahan hak akses, atau penghapusan antrean offline.

## 0.4.4 — Secure User Management
- Super Admin creates Auth accounts directly via Edge Function user-admin (admin, principal, operator, superadmin).
- Server checks active global role, valid user JWT, MFA AAL2, role allowlist, school and rate limit. Existing setMember also requires MFA.
- Account linking and audit in one SQL transaction; Auth creation and SQL are separate. Ambiguous linking is reported, never deletes accounts automatically.
- Responsive forms, school dropdown, secure random password generator, local error feedback. Cache version bump; no data deletion.

## 0.4.5 — Professional Workspace & User Administration
- Dedicated platform navigation and school/user/security workspaces; restrained color/typography and simplified school dashboard/login.
- School search independent of directory page, clearer account creation, copy password, preserved form during MFA, inline errors and backend readiness check.
- Edge Function modern default API key dictionaries and diagnostic codes; no relaxation of MFA or server authorization.
- Additive diagnostic migration. No destructive data changes. Cache version 0.4.5.
- 50 local unit/contract tests, 16 representative Chromium layouts; live deployment not verified.

## 0.4.10 — Operational Dashboard
- School dashboard: seven-day attendance trend, WIB date selection, explicit missing-data state, read-only school-scoped query and quick links limited by existing role access.
- Super Admin: page-scoped user search, role/status filters, reset, clearer listing state.
- Shared layout refinements; PWA shell version bump, existing activation flow retained.
- No SQL, Edge Function, or data migration. See docs/UPGRADE-0.4.10.md for validation and limitations.
