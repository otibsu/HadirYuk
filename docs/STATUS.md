# Status 0.4.0

- Source migrasi Supabase: dibuat dari arsip v0.3.1 yang terlampir; repository remote tidak diubah.
- 16 tabel inti, RLS, RPC 11 operasi, trigger ringkasan, indeks dan constraints: kode tersedia, SQL belum dieksekusi.
- Dashboard, akun admin/principal/operator, QR HID/kamera, masuk/pulang, import XLS/XLSX/CSV, kartu PDF 6/9, foto, rekap dan koreksi, kenaikan kelas (maks 100 siswa), antrean offline: UI lama dipertahankan dan data layer diganti; belum lulus integration.
- WhatsApp opsional: Edge Function, service-only RPC, webhook dan worker tersedia; cron dan Meta harus dikonfigurasi; 5 pesan per invocation default, belum load tested.
- Smart Pickup, Parent Portal, Digital Permission, analytics lanjutan, device presence, private object storage, backup otomatis, rollback akademik, full offline cold start, App Check equivalent/rate limiting, MFA enforcement, multi-school switcher belum tersedia. Bukan production-ready.
- Foto tetap base64 privat PostgreSQL, bukan Storage; UI bukan editor bebas. Limit data master 100/page, laporan 32 hari/5000 baris, rollover 100. Report pagination offset dapat berubah jika ada mutasi bersamaan. School lock serializes writes; benchmark perlu.
- 29 node tests (24 logika lama + 5 static contract) lulus; 14 TS/TSX files syntax-transpiled 0 errors. Tidak ada PostgreSQL runtime dan npm DNS EAI_AGAIN sehingga full typecheck, npm build, lockfile, SQL parser/execution, RLS, E2E, Deno runtime, load, device and real WA belum diverifikasi. Staging test SQL disertakan, belum dijalankan.
