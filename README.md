<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/fcdefcee-8d29-4552-a293-e888db37db31

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `NVIDIA_API_KEY` in [.env.local](.env.local) to your NVIDIA NIM API key (get one at build.nvidia.com)
3. Run the app:
   `npm run dev`

## Deploy ke Vercel

1. Push project ke GitHub, lalu *Import Project* di Vercel (framework terdeteksi Vite, `vercel.json` sudah diatur).
2. Di Project Settings → Environment Variables, isi `NVIDIA_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `FIREBASE_API_KEY` (lihat `.env.example`), lalu **Redeploy**.
3. Firebase Console → Authentication → Settings → Authorized domains: tambahkan domain `*.vercel.app` / domain kustom kamu.
4. Asisten AI berjalan sebagai Vercel Function di `api/assistant.ts` (`server.ts` hanya untuk dev lokal).

Lokal: salin `.env.example` ke `.env`, isi `NVIDIA_API_KEY`, lalu `npm install && npm run dev`.

### Domain `yansxiters.my.id`
1. Vercel → Project → Settings → Domains → tambahkan `yansxiters.my.id` (dan `www.yansxiters.my.id`, set redirect www → domain utama).
2. Di DNS registrar, buat record persis seperti yang ditampilkan Vercel di halaman Domains (biasanya A `76.76.21.21` untuk root dan CNAME `cname.vercel-dns.com` untuk `www`).
3. Firebase Console → Authentication → Settings → Authorized domains: tambahkan `yansxiters.my.id` dan `www.yansxiters.my.id`.

### Upload file tanpa Firebase Storage
Firebase Storage kini butuh paket Blaze, jadi upload memakai **Cloudinary** (paket gratis: gambar & PDF maks 10 MB, video maks 100 MB).
Server (`api/upload-sign.ts`) hanya menandatangani upload untuk admin yang login; API secret tidak pernah ke browser.
Jika Cloudinary belum diisi, gambar tetap tersimpan terkompres di Firestore dan PDF kecil (<= 640 KB) juga bisa; CV/video butuh Cloudinary atau tempel URL.
Deploy rules cukup: `firebase deploy --only firestore:rules` (`storage.rules` tidak dipakai lagi).

### Cloudinary: wajib aktifkan pengiriman PDF
Akun Cloudinary gratis memblokir pengiriman PDF secara default. Aktifkan di Console → Settings → Security → **Allow delivery of PDF and ZIP files**, kalau tidak, CV/sertifikat PDF tidak bisa dibuka (error 401).

### Diagnosis cepat: buka `/api/health`
Buka `https://yansxiters.my.id/api/health` di browser. Halaman ini **mengetes langsung** kunci Firebase, Cloudinary, dan NVIDIA ke layanannya, lalu menjelaskan mana yang salah dan cara memperbaikinya (kunci diisi pakai tanda kutip, key Firebase dibatasi referrer, model NIM tidak tersedia, dll.). Nilai rahasia tidak pernah ditampilkan. Setelah mengubah env di Vercel, **Redeploy** dulu baru cek lagi.

### Tes menyeluruh di Admin
Kalau `/api/health` hijau tetapi fitur tetap gagal, buka **/admin → Keamanan & Backup → "Jalankan tes menyeluruh"**. Tes ini menjalankan alur yang sama seperti saat kamu klik (login Firebase, izin upload, Bantu tulis, terjemahan, chat AI, streaming, rules Firestore) dan menunjukkan langkah mana yang gagal. Tombol **Salin hasil** menghasilkan laporan teks yang aman dibagikan (tidak memuat token atau kunci). `/api/health` juga menguji rute `/api/assistant`, `/api/upload-sign`, dan `/api/ai-admin` seperti yang dipanggil browser.
Kalau chat AI memakai jawaban cadangan, widget menampilkan catatan "Jawaban otomatis" dan penyebabnya tercatat di browser (F12 → Console, awalan `[AI Assistant]`).

### Upload gagal? Cek ini dulu
1. Buka `https://yansxiters.my.id/api/upload-sign` (atau `http://localhost:3000/api/upload-sign`). Harus tampil `"ok":true`; kalau `false`, daftar `missing` menunjukkan env yang belum diisi (hanya true/false, nilainya tidak pernah ditampilkan).
2. Pesan error upload yang tampil di bawah kotak uploader berasal langsung dari server, jadi sudah menjelaskan penyebabnya (bukan admin, key Firebase ditolak, Cloudinary belum diisi, dsb.).
3. Detail teknis ada di Vercel → Project → Logs.

### Jawaban AI streaming
Chat AI menampilkan jawaban sambil diketik (streaming). Handler yang sama (`api/assistant.ts`) dipakai Vercel dan dev lokal. Jika streaming gagal sebelum teks pertama, widget memakai jawaban cadangan lokal.

## Fitur: dua bahasa (ID/EN)
- Tombol **ID / EN** ada di Navbar. Bahasa awal mengikuti browser pengunjung (id → Indonesia, lainnya → English), pilihan disimpan.
- Teks antarmuka (menu, judul, tombol) ada di `i18n.ts`. Konten portofolio (bio, deskripsi proyek, dll.) diterjemahkan dari **Admin → tab "Terjemahan (EN)"**: klik *Terjemahkan yang belum & usang*, lalu cek/edit hasilnya per teks.
- Terjemahan disimpan terpisah (koleksi `translations`, dokumen `en`); data asli tidak pernah ditimpa. Kalau teks asli diubah setelah diterjemahkan, statusnya **Usang** dan situs menampilkan teks asli sampai diterjemahkan ulang.
- **Wajib deploy rules**: `firebase deploy --only firestore:rules` (menambah aturan `translations`).
- Panel Terjemahan dan tombol AI ada di `/admin` (AdminApp). Panel overlay lama (AdminDashboard) tidak mendapat fitur ini.

## Fitur: AI bantu tulis (Admin)
Di bawah kolom bio, About, pengalaman, deskripsi proyek, dan meta SEO ada tombol **Bantu tulis (AI)** (Rapikan / Persingkat / Kembangkan / Susun dari poin) dengan tombol Urungkan. Hasil baru tersimpan setelah klik Simpan. Endpoint `/api/ai-admin` hanya bisa dipakai admin (token Firebase diverifikasi di server), memakai `NVIDIA_API_KEY` yang sama.

## Fitur: statistik pengunjung
`index.html` memuat Vercel Web Analytics (tanpa cookie; tidak aktif di localhost dan tidak di `/admin`). Aktifkan di Vercel → Project → **Analytics** → Enable, lalu redeploy. Paket Hobby: 50.000 event/bulan; jika terlewati, pengumpulan dijeda (tanpa tagihan).

### Model NVIDIA NIM (penting)
Model gratis NVIDIA bisa dihentikan sewaktu-waktu. Contoh: `meta/llama-3.1-8b-instruct` berakhir 2026-08-26 (HTTP 410) dan di build.nvidia.com berstatus *Free Endpoint: Deprecated*.
Karena itu **kosongkan `NVIDIA_MODEL`** (atau hapus dari environment): server otomatis memilih model chat yang masih hidup dari daftar `/models` (menguji beberapa kandidat dengan panggilan kecil, hasilnya di-cache 10 menit). Kalau `NVIDIA_MODEL` diisi tetapi modelnya mati (404/410), server juga pindah otomatis. `/api/health` menampilkan model yang sedang dipakai.

### Kalau AI lambat atau timeout (endpoint gratis NVIDIA padat)
Endpoint gratis NVIDIA memakai antrean bersama, jadi kecepatannya naik-turun. Yang sudah dilakukan kode:
- Server mengukur kecepatan beberapa model dengan uji kecil dan memilih yang **tercepat** (kosongkan `NVIDIA_MODEL`). Model yang lambat/error dihindari 10 menit dan server langsung mencoba model lain.
- Batas waktu function 60 detik (`vercel.json`), jawaban dibuat ringkas (`max_tokens` kecil), terjemahan dikirim dalam potongan kecil 3 sekaligus.
- `/api/health` menampilkan model terpilih beserta kecepatannya; Tes menyeluruh di Admin menampilkan model dan lama tiap langkah.

Jika tetap lambat (lebih dari ~15 detik per jawaban), ganti penyedia. Kode memakai format OpenAI-compatible, jadi cukup ganti environment (nama variabelnya tetap `NVIDIA_*` karena alasan historis). Contoh Groq (paket gratis tanpa kartu kredit, cek batas terbaru di console.groq.com):
```
NVIDIA_API_KEY=gsk_...                       # API key dari console.groq.com
NVIDIA_BASE_URL=https://api.groq.com/openai/v1
NVIDIA_MODEL=llama-3.1-8b-instant            # cek nama model terbaru di console Groq
```
Lalu Redeploy dan buka `/api/health`.

### Email kontak (satu untuk semua)
Email yang tampil di situs kini **satu sumber**: ikon surat di Hero & Footer, teks di About & Contact, CV, dan chat AI semuanya memakai email yang sama. Di Admin (tab Profil maupun About) mengubah salah satu kolom email otomatis mengubah keduanya. Kalau data lama berisi dua email yang berbeda, muncul peringatan kuning dengan tombol untuk memilih salah satu. (Email *login admin* adalah hal lain: diatur di `firestore.rules` dan `ADMIN_EMAIL`.)

### Pemeriksa provider (cegah error "usePortfolio must be used within a PortfolioProvider")
Halaman `/admin` dirender **tanpa** `PortfolioProvider`. Karena itu komponen yang ikut tampil di admin (mis. `PdfViewer`, `ImageUploader`) tidak boleh memakai `usePortfolio()`/`useLocalizedData()`; pakai `useT()` (aman di luar provider). `npm run lint` kini juga menjalankan `scripts/check-providers.mjs` yang menggagalkan build jika aturan ini dilanggar.

### Peringatan `TS2688 ... 'vite/client'` di log Vercel
Peringatan itu tidak menggagalkan deploy (log tetap berakhir "Build Completed"). Penyebabnya: TypeScript 7 gagal menemukan `types: ["vite/client"]` saat mengompilasi function di `api/`. `tsconfig.json` kini memakai `types: ["node"]` dan `vite-env.d.ts` mendeklarasikan impor `?url` yang dipakai PDF worker.
