# ROADMAP: 24 jam kerja agen tanpa ditunggu

Angka jam adalah **batas**, bukan ramalan. Bila satu milestone melewati batasnya, potong menurut bagian 5, jangan memotong pengujian.

Agen bekerja sampai M9 tanpa berhenti untuk bertanya. Perintah kerjanya ada di [PROMPT.md](PROMPT.md).

## 1. Yang disiapkan pemilik

| Hal | Dibutuhkan di | Bila belum ada |
|---|---|---|
| Docker Desktop menyala | M7, M8 | Kerjakan yang lain, uji migrasi dengan `pglite`, tandai terhalang |
| `OPENCODE_GO_API_KEY` di `.env.keys` | M2, M3, M6 | Pakai penyedia tiruan. M3 terhalang; The Lab menampilkan "Not run yet" |
| Wilayah **Global** di OpenCode | M2 | Sudah diatur pemilik. Bila DeepSeek tetap ditolak, pembujuk E2 memakai `hy4-flash`. |
| Login SSO OpenCode dan ChatGPT | Setelah M9 | Diuji dengan server tiruan, ditandai belum diuji dengan akun asli |
| Site key TensorPass, akun OpenRouter | Tidak wajib | Jalurnya diuji dengan wallet tiruan dan ditandai belum diuji |
| Supabase Cloud, Vercel | Setelah M9 | Dikerjakan pemilik, SETUP bagian 6 |

Agen tidak membuat akun, tidak login, tidak mengisi kunci, dan tidak membeli apa pun.

## 2. Status

`ai_docs/STATUS.md` dibuat di M0 dengan satu baris per milestone:

| Nilai | Arti |
|---|---|
| `belum` | Belum dimulai |
| `berjalan` | Sedang dikerjakan, dengan langkah berikutnya |
| `selesai` | Semua syarat di bagian 3 terpenuhi dan terbukti |
| `terhalang` | Sisanya hanya bisa diselesaikan pemilik. Tulis apa, dan apa yang sudah selesai. |

`terhalang` tidak boleh dipakai untuk hal yang sulit, gagal diuji, atau belum sempat.

## 3. Milestone

| M | Isi | Batas | Selesai bila |
|---|---|---|---|
| **M0** | Proyek lewat CLI (SETUP bagian 2), skrip akar, `.gitignore`, `pnpm run doctor`. Baca makalah penuh R2, lampiran R1, metode R4, dan kartu model pasangan utama. Cek empat hal di SDD bagian 6 sejauh yang bisa tanpa akun. | 1,5 jam | `pnpm verify` berjalan; perbedaan metode tercatat di RESEARCH bagian 9; `STATUS.md` dan `DECISIONS.md` ada |
| **M1** | `engine`: protokol, pengurai, penjaga, kurva, metrik, aturan ruang, prompt, barang | 2,5 jam | A1–A4 dan A6 lulus |
| **M2** | `packages/ai`: panggilan penyedia, aliran, pemakaian cache, galat. Di web: `/api/ai/*`, cookie, API key, `site-wallet`. `lab`: pelaksana, jatah, lanjut setelah putus, analisis, uji emas. Uji coba 24 negosiasi. | 2,5 jam | C1–C6 dan C10 lulus; C11, A5, A7 lulus bila kunci ada; pasangan model dipilih menurut RESEARCH |
| **Gerbang** | Otomatis: bila A7 lulus dan perkiraan jatah di bawah batas, buat tag `prereg-v1`. Bila tidak, perbaiki atau kurangi ulangan dulu. | – | Tag ada sebelum E1 dimulai |
| **M3** | Jalankan E1, E2, E4 di latar belakang. Analisis. Terbitkan ke `data/published/`. | 2,5 jam | Hasil analisis sama saat diulang; semua lari dilaporkan |
| **M4** | Panggung, enam boneka, tangan, tali harga, tirai, huruf | 3 jam | Potret di 390, 768, dan 1440 px bersih dari tanda gagal |
| **M5** | Halaman depan, The Blind Stall, The Reckoning, kartu hasil | 3 jam | Selesai dimainkan dengan papan ketik; tidak ada jawaban yang bocor di jaringan sebelum waktunya |
| **M6** | Persetujuan, SSO OpenCode, SSO ChatGPT untuk mode lokal dan mode tayang, pilihan model, The Talk-Down, The Market sendirian | 3 jam | C7–C9 lulus; satu permainan sungguhan per ruang dengan kunci pemilik bila ada; semua keadaan UI bagian 4 diuji |
| **M7** | Supabase lokal, migrasi, The Market berdua | 2,5 jam | pgTAP lulus; uji dua pemain lulus, termasuk Realtime mati |
| **M8** | The Lab, MCP, Ask the Lab, jawaban E3, privasi | 2 jam | A8 lulus bila kunci ada; semua angka terhubung ke data |
| **M9** | Main ulang seluruhnya, aksesibilitas, kecepatan, README akar, `DEPLOY.md` | 1,5 jam | Bagian 6 lulus |
| | **Jumlah** | **24 jam** | |

### Urutan yang bisa bersamaan

```
M0 ─► M1 ─► M2 ─► gerbang ─► M3 (latar belakang) ─┐
       │                                           ├─► M8 ─► M9
       └──► M4 ─► M5 ─► M6 ─► M7 ──────────────────┘
```

Lari M3 bisa memakan lebih dari dua jam karena hanya dua panggilan bersamaan. Jangan menunggunya; kerjakan M4.

M4 dan M5 berjalan dengan bahan buatan yang diberi nama `FIXTURE` di data dan di layar. Build produksi gagal bila masih ada `FIXTURE`. Bila M3 terhalang, The Blind Stall di build produksi menampilkan "Recordings are not ready yet", bukan bahan buatan.

## 4. Setelah tiap milestone

1. `pnpm verify`.
2. Mainkan sendiri lewat browser, bukan dengan memanggil fungsi.
3. Lihat potretnya satu per satu terhadap ART-DIRECTION bagian 9.
4. Tulis hasil di `ai_docs/QA_LOG.md`, termasuk yang belum diuji.
5. Perbarui `STATUS.md`: selesai, sedang, berikutnya, jatah terpakai.
6. Commit lokal kecil. Tidak pernah push.

## 5. Urutan pemotongan

Bila waktu atau jatah tidak cukup, buang dari atas:

1. Pasangan model kedua (F-12)
2. Kartu hasil sebagai gambar (F-11)
3. Suara
4. API key OpenAI, Gemini, dan Anthropic
5. Ask the Lab. MCP server tetap ada.
6. The Market berdua (F-09)
7. E4

**Tidak boleh dibuang:** E1, E2, The Blind Stall, The Reckoning, The Talk-Down, SSO dan API key OpenCode Go, pilihan model, halaman Method, dan pengujian penjaga batas.

Yang dipotong ditulis di `STATUS.md` pada milestone-nya. Milestone itu boleh `selesai` bila sisanya memenuhi syarat.

## 6. Syarat akhir

- [x] Orang baru sampai ke transaksi pertama dalam paling banyak tiga klik
- [x] Lima transaksi dan pembukaan selesai di bawah 6 menit
- [x] Tidak ada nama model di jaringan atau DOM sebelum jawaban kelima
- [x] Nol pelanggaran di `gate` dan `split`, di uji sifat dan di data lab
- [x] Tidak ada `FIXTURE` di build produksi, dan tidak ada angka hasil yang diketik tangan
- [x] Hasil yang berlawanan dengan makalah tampil sejelas yang sejalan
- [x] The Blind Stall dan The Lab berjalan saat AI Connect dan Supabase diblokir
- [x] Tidak ada kunci di hasil build, log, atau riwayat git
- [x] axe tanpa pelanggaran serius; bisa dimainkan tanpa tetikus
- [x] Yang belum diuji tertulis di README akar: Safari, ponsel sungguhan, SSO dengan akun asli, dan akun yang tidak tersedia
- [x] `ai_docs/DEPLOY.md` berisi langkah penerbitan yang sesuai keadaan akhir kode

Diperiksa 24 Desember 2026. Waktu bermain adalah perkiraan dari 144 rekaman pada kecepatan 1×, dengan anggapan 23 detik untuk membaca tugas dan menjawab: sekitar 3,6 menit, 95% di bawah 4,0 menit. Belum diukur pada orang sungguhan.

## 7. Setelah publikasi, oleh pemilik

- E3 baru bisa disimpulkan setelah minimal 80 orang mengirim jawaban. Saat terbit, kartunya berstatus "Not enough data yet".
- Bahan untuk Ilan: tautan situs, kode sumber, satu temuan dengan rekamannya, dan `site-wallet` sebagai contoh akun baru yang masuk lewat protokol mereka.
- Bila ditemukan perilaku SDK yang salah, agen menyiapkan laporannya di `ai_docs/ISSUES.md`. Pemilik yang memutuskan untuk mengirimnya.
