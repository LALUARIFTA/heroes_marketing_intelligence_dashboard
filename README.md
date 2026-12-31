# HEROES — Marketing Intelligence Dashboard

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

Template frontend untuk memantau pendapatan, performa kampanye, prospek, dan segmen audiens. Demo berjalan langsung di browser tanpa login, backend, atau API key.

**[Buka demo GitHub Pages](https://laluarifta.github.io/heroes_marketing_intelligence_dashboard/)**

![Preview HEROES: metrik pemasaran, tabel kampanye, grafik channel mix, dan ringkasan pendapatan](docs/preview/dashboard.png)

## Isi template

- **Overview:** metrik pendapatan, prospek, konversi, dan grafik interaktif.
- **Campaigns:** buat, edit, dan hapus kampanye; cari, filter, urutkan, atau ekspor data ke CSV.
- **Analytics, Leads, dan Audience:** telusuri hasil konversi, prospek, dan segmen audiens.

Seluruh data awal adalah contoh. Perubahan tersimpan di browser masing-masing dan tidak dibagikan ke pengunjung lain. Pilih **Reset Data Default** dari menu profil untuk mengembalikan data awal.

## Jalankan secara lokal

Gunakan Node.js 22.12+ dan npm. GitHub Actions memakai Node.js 24.

```bash
cd frontend
npm ci
npm run dev
```

Buka URL yang ditampilkan Vite. Untuk membuat dan mencoba build produksi:

```bash
npm run build
npm run preview
```

## Struktur

| Lokasi | Isi |
| --- | --- |
| `frontend/index.html` | Entry HTML dan kerangka navigasi |
| `frontend/src/main.js` | Tampilan, aksi, dan interaksi dashboard |
| `frontend/src/data/` | Data demo dan penyimpanan lokal |
| `frontend/src/styles/` | Gaya dasar dan integrasi Tailwind CSS |
| `frontend/src/ui/` | Rendering grafik (Chart.js) dan ikon (Lucide) |
| `frontend/public/` | Favicon dan gambar demo |
| `docs/preview/` | Gambar preview untuk README |
| `.github/workflows/deploy-pages.yml` | Build dan deploy GitHub Pages |

## Gunakan sebagai template

1. Pilih **Use this template** di GitHub atau clone repo. Ubah data contoh di `frontend/src/data/demo.js`, merek di `frontend/index.html`, dan gaya di `frontend/src/styles/dashboard.css`.
2. Di repo Anda, buka **Settings → Pages** dan pilih **GitHub Actions** sebagai sumber deployment.
3. Push ke `main` atau jalankan **Deploy GitHub Pages** di tab **Actions**. Buka URL dari deployment yang selesai dan ganti link demo di README salinan Anda.

Build statis ada di `frontend/dist/` dan bisa diunggah ke hosting statis lain. Font, ikon, grafik, dan gambar demo dilayani bersama build. Foto contoh berasal dari [Unsplash](https://unsplash.com/license).
