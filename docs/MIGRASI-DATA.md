# Migrasi data Firebase lama ke Supabase (opsional)

Paket ini tidak terhubung ke akun Firebase atau Supabase Anda. Migrasi bukan sinkronisasi otomatis. Jika Firestore kosong, lewati bagian ini. Simpan backup terenkripsi, akses terbatas dan lakukan staging sebelum cutover. Selesaikan seluruh antrean scanner Firebase atau koreksi manual sebelum pembekuan. Jangan menulis absensi di kedua sistem.

## Data inti yang dapat diimpor
Template menerima JSON yang sudah dinormalisasi dari subkoleksi `schools/{schoolId}` lama: `people`, `attendance`, `classes`, `portraits`. Ekspor melalui operator berwenang (Firebase Admin SDK atau export organisasi, konversi secara lokal; Firestore managed export bukan JSON format ini). Sertakan ID dokumen sebagai `id`, konversi semua Timestamp ke ISO 8601; `inAt/outAt` harus sesuai waktu asli, `inCapturedAt/outCapturedAt` opsional. Salin `code` sebagai string dan `qr` persis, `active`, `cardActive` sebagai boolean. Jangan membuat token baru untuk kartu aktif. Persetujuan WhatsApp direset false agar verifikasi ulang. Kartu lama yang telah diganti tidak diimpor dan akan ditolak. Catatan historis mempertahankan nama, kelas, tahun, jam dan ID yang tersimpan. Foto opsional.

Format contoh (fiktif, QR di bawah hanya placeholder format):
```json
{"people":[{"id":"old-person-id","kind":"student","code":"0001","name":"Siswa Dummy","className":"1A","guardian":"","phone":"","qr":"HY1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA","active":true,"cardActive":true}],"attendance":[],"classes":[{"id":"old-class-id","name":"1A"}],"portraits":[]}
```

Simpan JSON di folder `private-export` (diabaikan git). Buat SQL lokal:
```bash
node scripts/prepare-legacy.mjs private-export/input.json private-export/import.sql
```
Periksa output, edit `target_school` bila perlu. Target `hy_schools` harus sudah dibuat, dan `hy_people` serta `hy_attendance` kosong. Jalankan SQL sebagai pemilik DB melalui koneksi TLS yang diotorisasi (mis. psql dengan connection string dari Connect; simpan password secara aman). Untuk data pribadi, jangan tempel bulk export ke SQL Editor yang menyimpan query history. Transaksi rollback bila ada constraint error. Bandingkan jumlah profil dan absensi, token aktif, token diblokir, riwayat dan statistik. Atur tahun ajaran sesuai sumber sebelum import. Uji dengan beberapa kartu lama nyata tanpa mengekspos data.

## Tidak tercakup oleh importer
Akun Auth/UID/password, perangkat, koreksi/audit historis, riwayat perpindahan kelas, event IDs, antrean/log WhatsApp, metadata persetujuan dan data lain. Simpan arsip terenkripsi dan migrasikan terpisah setelah mapping disetujui; jangan mengklaim seluruh riwayat administratif sudah dimigrasi. Akun dibuat ulang melalui Supabase Auth, perangkat diotorisasi dengan UID baru. Antrean offline Firebase tidak ditransfer otomatis. Prosedur backup/restore dan rollback cutover perlu diuji: backup database target, export delta bila ada perubahan, kembalikan frontend lama hanya setelah rekonsiliasi transaksi.
