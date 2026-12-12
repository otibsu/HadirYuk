# HadirYuk 0.4.6 — Account Flow Fix

Prasyarat: source v0.4.5 sudah terpasang; SQL dan Edge Function user-admin versi 0.4.5 sudah dipasang. Paket ini tidak menggantikan backend tersebut.

1. Backup branch GitHub. Ekstrak patch dan salin file sesuai path relatif repository; commit ke main.
2. Tunggu deployment Vercel Ready. Buka domain deployment terbaru pada tab Incognito untuk uji awal (login ulang).
3. Pengguna > Tambah pengguna. Lengkapi nama, email, sekolah (kecuali Super Admin), role, password kuat, konfirmasi identitas.
4. Jika sesi belum AAL2, tombol Verifikasi & lanjutkan mengarahkan ke bagian verifikasi di halaman yang sama. Aktifkan Authenticator bila belum terdaftar, scan QR rahasia, lalu masukkan kode 6 digit. Jika telah terdaftar, langsung masukkan kode. Jangan membagikan QR/kode.
5. Setelah terverifikasi, klik kembali ke tombol Buat akun lalu klik Buat akun. Verifikasi sendiri tidak membuat akun. Backend tetap memeriksa token, Super Admin, MFA dan rate limit. Uji akun dummy terlebih dahulu.
6. Jika muncul kegagalan backend, menu Keamanan > Periksa backend. Kirim pesan kesalahan tanpa token/password. Jangan mengulang pembuatan akun jika respons tidak pasti; cek daftar pengguna/Auth dulu.
7. Jika browser biasa menampilkan versi lama, unregister service worker, hapus hanya cache hadiryuk-shell lama, reload Ctrl+Shift+R. Jangan hapus IndexedDB/site data; antrean absensi offline harus dipertahankan.

Tidak ada SQL tambahan, perubahan Edge Function atau Environment Variables. Backend tetap versi 0.4.5. Versi frontend menjadi 0.4.6. Rollback: revert commit patch. Pengujian lokal: 50 tes lama + 3 kontrak alur, pemeriksaan sintaks TypeScript dan JS. Full build dan autentikasi Supabase nyata belum diverifikasi; kontrak kode bukan pengujian browser end-to-end.
