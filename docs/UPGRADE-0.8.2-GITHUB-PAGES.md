# HadirYuk 0.8.2 — GitHub Pages

Patch ini memperbaiki deployment dari source React/TypeScript yang terbaca langsung
oleh GitHub Pages (404 main.tsx, manifest dan ikon). GitHub Actions membangun
source menjadi HTML/CSS/JavaScript di dist lalu menerbitkan dist. Base path
mengikuti hasil configure-pages (misalnya /HadirYuk/), termasuk PWA.

## Langkah upgrade (dari 0.8.1)

1. Backup branch/tag yang terakhir berfungsi. Ekstrak ZIP; salin hanya isinya
   ke root repository lama. Jangan unggah ZIP atau folder pembungkus.
   Pertahankan folder src, public, scripts, tests, docs, supabase dan lainnya.
   Pastikan .github/workflows/deploy-pages.yml benar-benar ada di GitHub.
   Bila folder tersembunyi tidak ikut terunggah, buat file tersebut lewat
   Add file → Create new file menggunakan nama lengkap tersebut dan salin YAML.
2. Repository → Settings → Pages → Build and deployment → Source → GitHub Actions.
   Jangan pilih Deploy from a branch (source mentah belum menjadi JavaScript).
3. Settings → Secrets and variables → Actions → Variables → New repository variable.
   Buat:
   - VITE_SUPABASE_URL: URL proyek Supabase lama (https://<project-ref>.supabase.co).
   - VITE_SUPABASE_PUBLISHABLE_KEY: publishable key atau legacy anon key proyek yang sama.
   - VITE_HY_RECOVERY_ENABLED: false (opsional; default false, tanpa SMTP).
   Jangan masukkan secret key, service_role atau password DB ke frontend maupun repository.
   Variabel Vercel tidak otomatis disalin ke GitHub. Build Pages gagal dengan pesan
   konfigurasi jika dua nilai wajib tidak terisi.
4. Actions → Deploy HadirYuk to GitHub Pages → Run workflow, pilih branch default
   (biasanya main). Push main/master juga memicu deployment. Lihat build dan deploy
   hingga berhasil. Jika belum diaktifkan, izinkan GitHub Actions pada repository.
   Buka URL deployment dari Settings → Pages. Contoh:
   https://otibsu.github.io/HadirYuk/ (huruf besar/kecil sesuai nama repo).
5. Supabase → Authentication → URL Configuration. Jika Pages menjadi hosting utama,
   perbarui Site URL ke URL Pages; jika hosting lama masih aktif, pertahankan URL
   yang diperlukan dan masukkan URL Pages pada Redirect URLs bila memakai alur redirect.
   Login password tidak memerlukan SMTP. Tidak ada SQL atau Edge Function baru.
6. Setelah deployment berhasil, buka tab incognito dan uji login dengan akun yang
   sudah ada. Jika tab biasa masih menampilkan versi lama, simpan pekerjaan,
   pastikan antrean lokal telah tersinkron, lalu hard reload (Ctrl+Shift+R).
   Jangan menghapus site data/IndexedDB untuk mengatasi cache.

## Jika masih error
- Actions: buka run terbaru → build → langkah merah; kirim teks error terakhir
  (jangan kirim token/password). Pastikan semua file patch di path yang tepat.
- 404 main.tsx: Pages masih menayangkan source mentah/hasil deployment lama.
- 404 aset di root domain: pastikan workflow baru dipakai, bukan workflow lama.
- Login nonaktif: periksa dua Variables dan jalankan workflow lagi.
- Login gagal: periksa URL/key proyek yang benar, Auth dan role. Jangan reset database.
- Gunakan origin/subdomain tersendiri jika akun GitHub Pages juga menyajikan aplikasi
  tidak tepercaya; path berbeda pada satu origin bukan batas keamanan browser.

## Build lokal
Node 24. npm ci --include=dev; npm test. Untuk simulasi Pages:
Linux/macOS: HADIRYUK_BASE_PATH=/HadirYuk npm run build
PowerShell: $env:HADIRYUK_BASE_PATH='/HadirYuk'; npm run build
Vercel/custom domain di root: tanpa HADIRYUK_BASE_PATH atau gunakan /.
Variabel VITE_* dimasukkan saat build; jangan commit .env.local.
