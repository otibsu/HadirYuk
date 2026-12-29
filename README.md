# Racik AI Lokal 4.0.0 · Studio Pro

Editor video dan alat pemasaran berbahasa Indonesia untuk Android, iPhone, dan komputer. Mulai dari rekaman sendiri agar bentuk, warna, merek, dan cara pemakaian produk sesuai kenyataan. Pakai model video hanya untuk adegan tambahan yang sulit direkam. Penggunaan aplikasi tidak memerlukan kunci API atau langganan inferensi. Unduhan model, pemrosesan, dan penyimpanan memakai kuota, daya, dan perangkat Anda.

## Memasang patch di GitHub

Paket **RacikAI-Lokal-v4.0.0-Studio-Pro-Patch.zip** hanya memuat file baru atau berubah terhadap **RacikAI-Lokal-v3.0.0-GitHub.zip**. Pastikan repositori berisi edisi Lokal 3.0.0. Bila belum punya repositori, ekstrak paket 3.0.0 terlebih dahulu.

1. Cadangkan perubahan Anda. Ekstrak patch di folder utama yang berisi `package.json` dan `docs`. Gabungkan folder dengan nama yang sama dan izinkan penggantian file yang cocok. Pertahankan file lama lainnya. Jika pernah mengubah sendiri suatu file, periksa perbedaannya dahulu.
2. Unggah isi yang sudah digabung atau commit perubahan ke cabang yang dipakai. Pertahankan jalur file, termasuk `docs/index.html`, `docs/demo/`, `docs/assets/`, `docs/art/`, dan `docs/ucapan/`. Mengunggah ZIP sebagai satu file tidak akan memperbarui aplikasi. Aset lama dengan nama acak yang sudah tidak dirujuk boleh tetap ada.
3. Di GitHub, periksa **Settings → Pages → Deploy from a branch → main → /docs → Save** atau gunakan cabang Pages yang sudah aktif. Direktori publik untuk hosting statis lain juga `docs`. Situs sudah dibangun. Anda tidak perlu menjalankan npm untuk memakainya.
4. Setelah publikasi selesai, tutup semua tab situs, buka kembali lewat HTTPS dan pilih **Studio Pro**. Pintasan langsung menggunakan akhiran `/index.html#studio` di alamat situs Anda. Untuk aplikasi layar utama, tutup juga jendela aplikasi lama. Simpan proyek dan unduh hasil sebelum memperbarui. Menghapus data situs akan menghapus proyek lokal.

Gunakan Git atau unggah folder dari komputer bila browser HP tidak mempertahankan struktur. Hindari memasukkan rekaman pribadi, konfigurasi rahasia, program Wan dan bobot model ke repositori. Situs GitHub Pages menayangkan file statis. Komputer pribadi menjalankan layanan Wi-Fi secara terpisah.

## Coba dalam satu menit

Buka di Chrome Android atau Safari iPhone. Pilih **Studio Pro** atau **Editor** di navigasi HP, kemudian **Coba proyek contoh → Putar → Ekspor → Proses ekspor → Unduh video**. Tiga klip iklan fiktif Jeruk Manis berdurasi total 7,5 detik dibuat di Blender. Gerakan kaleng, irisan jeruk, kamera, dan tetesan sudah dirender dalam ruang 3D. Efek suara dibuat dengan Sound, dipotong, disusun ulang dan dicampur mengikuti pergantian adegan. Trek ini bisa dihapus atau diganti lewat **Audio → Musik**. Contoh ini memperlihatkan penyuntingan video. Kualitasnya tidak mewakili hasil generasi model Wan.

## Menyunting rekaman HP

1. Tekan **Proyek baru → Pilih video dan foto**. Untuk iklan BosBambu, coba rekam hasil pagar dari jauh, tangan mengukur area, detail ikatan, proses pemasangan, lalu hasil akhir. Gunakan pencahayaan serupa. Rekam tiap aksi sekitar 3–5 detik, tahan kamera sebentar sebelum dan sesudah gerakan.
2. Atur urutan cerita di linimasa. Pada **Potong**, pilih tempo lalu **Susun**. Model kecil menilai gerak, ketajaman, cahaya, dan kontras pada beberapa frame. Urutan klip tetap. Koreksi titik awal dan durasi agar momen penting tidak terpotong. Menekan Susun kembali mengganti pengaturan potong dan kecepatan.
3. Gunakan belah, geser, duplikat, hapus, atau urungkan. **Sisipkan detail otomatis** memilih cuplikan pendek dari sumber video lain dan memperbesar bidangnya. Periksa kecocokan adegan karena sistem tidak mengenali arti produk. Bedakan kecepatan awal dan akhir bila ingin percepatan bertahap.
4. Dalam **Visual**, pilih warna, atur pembesaran dan posisi objek. Pilih 9:16 untuk layar vertikal, 16:9 untuk horizontal, atau 1:1 untuk persegi. Teks bersifat opsional.
5. Dalam **Audio**, atur suara rekaman, musik yang boleh Anda gunakan, dan narasi terpisah. **Ikuti ketukan** mendekatkan titik potong ke puncak energi audio. Perubahan kecepatan ikut mengubah nada rekaman asli. Musik dan narasi dimulai dari awal video.
6. Dalam **Subtitle**, buat teks per klip atau teks berwaktu. Anda bisa mengimpor dan mengunduh SRT. **Buat subtitle otomatis → Mulai transkripsi** memuat Whisper Tiny saat diperlukan. Sumbernya trek narasi jika ada, atau suara rekaman yang aktif. Gunakan suara bahasa Indonesia yang jelas. Periksa ejaan, harga, nama merek, dan waktu setelah perubahan potongan.
7. Pilih **Simpan** agar proyek bisa dibuka kembali di **Proyek Saya**, kemudian **Ekspor**. Uji dengan **Hemat** dahulu. Gunakan HD atau Full HD untuk hasil akhir jika perangkat cukup kuat. Layar harus tetap aktif. Periksa gambar dan audio pada berkas unduhan.

| Bahan atau hasil | Batas Studio Pro |
| --- | --- |
| Linimasa | 16 klip, total 120 detik, hingga 420 MB bahan visual |
| Rekaman | 0,35–180 detik, hingga 180 MB per video |
| Foto | Hingga 20 MB per gambar |
| Audio tambahan | Hingga 38 MB per trek |
| Subtitle SRT | Hingga 180 kB, 250 entri |
| Hasil | Target 24 fps, sisi pendek 540, 720, atau 1080 piksel. MP4 H.264 dengan AAC bila didukung, WebM atau perekam browser sebagai cadangan |

Untuk HP terbatas, mulai dari 3–5 klip pendek 1080p, tutup tab lain, lalu ekspor HD. Rekaman 4K panjang bisa menghabiskan RAM meski ukuran berkas lolos. Jika audio hilang atau MOV/HEVC tidak terbaca, gunakan MP4 H.264 dengan AAC atau tambahkan narasi terpisah. Setelan resolusi tinggi tidak memulihkan detail sumber. Perekam cadangan bekerja mendekati durasi video dan bisa melewatkan frame pada perangkat yang sibuk.

## Naskah, iklan, dan asisten

- Gunakan **Video AI → Naskah → Susun adegan**. Ubah tujuan, aksi, sudut kamera, teks, ajakan dan keterangan afiliasi. Pilih **Kirim naskah ke Studio Pro**. Pada panel **Naskah**, tulis satu kalimat singkat per adegan lalu tekan **Terapkan ke klip** jika menghendaki teks.
- **Iklan Produk**, **Ide Konten** dan **Alat Marketing** membantu menyusun materi pemasaran. Periksa klaim sebelum publikasi. **Animasi foto** masih tersedia untuk efek gerak sederhana pada gambar.
- **Racik Mini** memakai regresi logistik untuk 9 kategori dengan 72 contoh awal. Pilih **AI Lokal → Ajari kategori produk → Latih ulang** untuk menambah hingga 60 contoh pribadi. Data bisa diekspor dan diimpor. Model penilai cuplikan dilatih dari 24 contoh fitur sintetis. Kedua model kecil ini tidak mengubah bobot model bahasa atau video.
- **Qwen3 0,6B** bersifat opsional. Pilih **AI Lokal → Unduh Qwen · 397 MB** untuk menggunakan asisten di CPU melalui WebAssembly. Bila perlu, simpan [berkas GGUF yang cocok](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/50968a4468ef4233ed78cd7c3de230dd1d61a56b/Qwen3-0.6B-Q4_K_M.gguf) dan gunakan **Pilih GGUF di perangkat**. Aplikasi memeriksa ukuran dan SHA-256. Pilih **Ke Studio Pro** pada jawaban yang ingin dipakai. Simpan draf karena percakapan bersifat sementara.
- **Whisper Tiny** berjalan dalam worker di browser. Pemakaian awal membutuhkan koneksi ke Hugging Face dan ruang untuk mesin serta model. Audio untuk subtitle diproses lokal. Jika jaringan membatasi unduhan, gunakan SRT atau tulis subtitle secara manual.

## Membuat adegan baru dengan AI

Model pralatih diunduh terpisah. Racik tidak memuat bobot ChatGPT, Seedance atau Dreamina. Waktu proses, kualitas, ketepatan teks dan konsistensi objek bergantung pada model serta perangkat. Gunakan satu aksi per klip. Contoh arahan untuk cuplikan pendukung iklan pagar adalah “Close-up of a finished woven bamboo fence. A morning breeze moves the leaves behind it. The camera tracks gently to the right. Soft daylight, realistic textures, one continuous shot.” Tambahkan logo dan harga yang akurat saat penyuntingan.

### Teks ke video melalui browser

**Video AI → Teks ke video** memeriksa dukungan GPU sebelum mengunduh Wan 2.1 T2V 1,3B, sekitar 6,7 GB. Model memerlukan WebGPU, shader-f16, encoder H.264 yang sesuai, RAM dan memori GPU yang cukup. Banyak HP tidak sanggup menjalankannya. Pemeriksaan awal tidak menjamin memori cukup. Coba 2 detik dalam mode uji di komputer yang sesuai. Pilihan 2, 3, dan 5 detik menghasilkan klip tanpa suara pada 16 fps. Setelah selesai, gunakan **Tambah ke Studio Pro** dari hasil klip.

### Foto atau teks ke video melalui GPU komputer

Mode opsional ini memanggil program resmi [Wan 2.2 TI2V-5B](https://github.com/Wan-Video/Wan2.2) di komputer pribadi. Acuan konfigurasi satu GPU dari proyek Wan menggunakan minimal 24 GB VRAM untuk perintah dengan pemindahan sebagian beban ke CPU. Siapkan RAM dan ruang disk untuk bobot, Python, Git, GPU NVIDIA, driver, serta lingkungan PyTorch CUDA yang kompatibel. Ikuti petunjuk resmi untuk versi perangkat lunak. Pemasangan dependensi, terutama FlashAttention, dapat memerlukan lingkungan Linux. Peluncur Windows hanya menjalankan lingkungan yang sudah siap.

Dari folder utama Racik, aktifkan lingkungan Python yang sudah berisi PyTorch CUDA. Unduh kode dan bobot sekali mengikuti petunjuk proyek resmi. Bila sudah terpasang di tempat lain, langsung gunakan perintah terakhir dengan kedua jalur yang sesuai.

```sh
git clone https://github.com/Wan-Video/Wan2.2.git
python -m pip install -r Wan2.2/requirements.txt
python -m pip install -U huggingface_hub
hf download Wan-AI/Wan2.2-TI2V-5B --local-dir Wan2.2-TI2V-5B
python runtime/wifi.py --wan ./Wan2.2 --weights ./Wan2.2-TI2V-5B
```

Di Windows, **Mulai-Wan22.bat** menjalankan perintah terakhir dengan Python dari `.venv` jika tersedia atau Python aktif. Opsi **Mulai-WiFi.bat** atau `python runtime/wifi.py` menjalankan mode browser Wan 2.1 saja dan tidak membutuhkan paket Python eksternal. Gunakan Python 3.9+ untuk penghubung Wi-Fi.

1. Sambungkan HP dan komputer ke satu jaringan Wi-Fi pribadi. Biarkan terminal dan tab komputer yang terbuka otomatis tetap hidup. Gunakan alamat **HP** dari terminal yang berakhir dengan `:8765/#hp`. Alamat komputer berisi rahasia pengendali. Jangan bagikan.
2. Buka **Video AI → Teks ke video** di alamat HP tersebut. Masukkan kode 12 karakter dari terminal lalu **Sambungkan**. Pada **Mesin di komputer**, pilih **Wan 2.2 · foto atau teks**. Opsi ini hanya muncul saat peluncur Wan 2.2 aktif dan HP terhubung.
3. Isi aksi utama, pilih 9:16 atau 16:9, lalu unggah foto awal jika perlu. Gunakan bentuk foto yang mendekati hasil tujuan karena rasio referensi berpengaruh. Periksa prompt, coba 2 detik, lalu pilih **Kirim ke komputer**. Uji cepat memakai 22 langkah, Detail 42 langkah. Mode ini meminta 24 frame per detik ditambah satu frame awal.
4. Periksa tugas di komputer dan pilih **Proses di komputer ini**. Tunggu, lalu unduh hasil di HP atau teruskan ke Studio Pro. Jika koneksi terputus, coba **Ambil video terakhir** sebelum mengirim tugas baru. Satu tugas disimpan di memori. Ctrl+C menghentikan layanan.
5. Wi-Fi lokal memakai HTTP tanpa enkripsi. Hindari jaringan umum, data sensitif dan penerusan port. Prompt, pengaturan dan foto yang dipilih dikirim ke komputer. Status dan hasil kembali ke HP. Halaman LAN bisa memiliki dukungan encoder lebih terbatas. Untuk menyunting di situs HTTPS, unduh klip lalu impor dari galeri.

## Penyimpanan dan pengembangan

Proyek disimpan di IndexedDB untuk browser dan alamat situs yang dipakai. Halaman privat, GitHub Pages, mode Wi-Fi dan aplikasi layar utama dapat mempunyai penyimpanan terpisah. Perubahan alamat atau pembersihan data dapat menghilangkan akses ke draf. Cadangkan berkas hasil, sumber, SRT dan latihan. Pada GitHub Pages, buka daring sekali dan tambahkan ke layar utama jika diperlukan. Kerangka situs dapat disimpan di cache. Media contoh, model dan beberapa komponen tambahan memerlukan koneksi saat pertama dipanggil atau setelah cache dibersihkan.

Untuk mengubah kode sumber, gunakan Node.js 22.13+ atau 24. Jalankan perintah ini dari direktori utama setelah patch digabung.

```sh
npm ci --ignore-scripts
npm run build
npm test
python -B -m unittest discover -s tests -p "*_test.py"
npm run dev
```

Perintah build mengganti isi `docs`. Unggah hasilnya setelah mengubah kode. Gunakan `python3` bila diperlukan. Uji otomatis mencakup pemotongan, perubahan tempo, subtitle, enkoder AAC, penyusunan naskah, aset Pages, dan alur tugas Wi-Fi. Uji Wan menggunakan model pengganti untuk memeriksa komunikasi dan perintah. Pengujian ini tidak mengukur kecepatan atau kualitas inferensi GPU.

Antarmuka terletak di `app/`, logika potong di `lib/cut.js`, ekspor di `lib/reel.js`, dan penghubung komputer di `runtime/wifi.py`. Rujukan tersedia di [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [Qwen](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF), [Whisper Tiny](https://huggingface.co/onnx-community/whisper-tiny), [Wan 2.1](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B-Diffusers), dan [Wan 2.2](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B). Pemberitahuan pustaka dan sumber kode pihak ketiga ada di `docs/NOTICE.txt`.
