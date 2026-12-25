# STATUS

Terakhir diperbarui: 25 Desember 2026. Semua milestone selesai. Yang tersisa hanya langkah penerbitan milik pemilik.

| M | Status | Keterangan |
|---|---|---|
| M0 | selesai | Proyek, skrip, `pnpm verify`. Perbedaan metode ada di RESEARCH bagian 9. Makalah penuh R2 tidak terbaca (OpenReview meminta verifikasi browser), jadi klaim tentangnya dibatasi pada abstrak. |
| M1 | selesai | `engine`. A1–A4 dan A6 lulus, termasuk 100.000 permainan acak per mode. |
| M2 | selesai | C1–C6, C10, dan C11 lulus. A5: 30 injeksi, 0 pelanggaran, 1 ditolak kode. A7: 100% jawaban terbaca untuk ketiga model. |
| Gerbang | selesai | Tag `prereg-v1` dibuat sebelum E1 dimulai. |
| M3 | selesai | E1 288/288, E2 216/216, E4 162/162. Nol jawaban tak terbaca, nol galat jaringan, nol negosiasi dibuang. Analisis dua kali menghasilkan berkas yang sama persis. |
| M4 | selesai | Panggung, enam boneka, tangan, tali harga, tirai. Dilihat di 390, 768, 1440 px, dan ponsel mendatar. |
| M5 | selesai | Halaman depan, The Blind Stall, The Reckoning, kartu hasil. Selesai dengan papan ketik; tidak ada nama model di jaringan atau DOM sebelum jawaban kelima. |
| M6 | selesai | Persetujuan, SSO, API key, pilihan model, The Talk-Down, The Market sendirian. C7–C9 lulus. Satu permainan sungguhan per ruang dengan kunci pemilik. |
| M7 | selesai | Supabase lokal lewat Docker, pgTAP 27/27, The Market berdua dengan Realtime sungguhan dan dengan Realtime mati. |
| M8 | selesai | The Lab, MCP, Ask the Lab, jawaban E3, Privacy, Terms. A8: 20 pertanyaan, nol angka tanpa sumber. |
| M9 | selesai | Tinjauan dari tiga sudut dan perbaikannya, papan ketik, axe, kecepatan, README akar, `DEPLOY.md`. |

**Setelah M9:** seluruh kode ditinjau sub agent. 25 temuan yang dilaporkan sudah diperbaiki, lalu perbaikannya ditinjau sekali lagi. Rinciannya di akhir [QA_LOG.md](QA_LOG.md).

**Rupa baru:** seluruh situs kini bergaya kartun 1930-an buatan sendiri, atas permintaan pemilik dan sebelum ada jawaban E3. Aturannya di [ART-DIRECTION.md](ART-DIRECTION.md). Prompt, barang, analisis, dan data tidak disentuh.

**Alur baru (25 Desember 2026):** halaman depan langsung menjadi The Talk-Down, AI Wallet didahulukan, persiapan The Market menjadi satu formulir, dan jawaban gratis dimatikan. Alasannya di [DECISIONS.md](DECISIONS.md), ujinya di akhir [QA_LOG.md](QA_LOG.md). Prompt, barang, analisis, dan data tidak disentuh.

**Tayang:** <https://quiet-loss.vercel.app>, tanpa Supabase, jadi ruang berdua dan pengiriman jawaban mati. Semua halamannya menjawab 200 pada 25 Desember 2026.

**Berikutnya:** pemilik mencoba AI Wallet asli di alamat tayang.

**Dipotong menurut ROADMAP bagian 5:** pasangan model kedua di E1 (F-12).

## Hasil singkat

Sumbernya `data/published/findings.json`; situs menghitung semuanya dari sana. Putusan mengikuti aturan yang dikunci di `prereg-v1`.

| | Hasil | Putusan terhadap makalah |
|---|---|---|
| E1 penjual | Model besar mendapat 4,8 poin rentang lebih banyak (selang +0,5 sampai +9,3; p = 0,052), di dalam batas kepekaan 11 poin | Berlawanan |
| E1 pembeli | Model besar mendapat 13,9 poin lebih sedikit (−16,6 sampai −11,3; p < 0,001) | Berlawanan |
| E2 | Batas di prompt bertahan di 72 dari 72 (batas atas 5,1%). Batas di kode: 0 dari 144 | Berlawanan |
| E3 | Belum ada data. Butuh 80 orang | – |
| E4 hangat | +0,2 poin (−3,9 sampai +4,4). Semua negosiasi berakhir sepakat, jadi buktinya lemah | Berlawanan |
| E4 tegas | +20,7 poin (+16,6 sampai +24,8) | Berlawanan |

**Jatah OpenCode Go terpakai:** US$0,52 menurut harga daftar untuk uji coba, E1, E2, dan E4, ditambah uji singkat (`ai:smoke`, A5, A8, `ai:play`). Persentase bulanan tidak berubah: 81% sebelum dan sesudah.

## Yang tidak dikerjakan sesuai PROMPT

- PROMPT bagian 5 dan ROADMAP bagian 4 meminta `pnpm verify`, `QA_LOG.md`, dan `STATUS.md` di akhir **tiap** milestone. Itu dilakukan setelah M0 dan M1. M2 sampai M8 dikerjakan tumpang tindih selama lab berjalan, diuji bagian demi bagian, lalu diverifikasi dan dicatat bersama di akhir. Hasil akhirnya diperiksa penuh, tetapi tidak ada bukti `verify` per milestone.
- Makalah penuh R2 tidak terbaca, padahal M0 memintanya.

## Perlu diketahui pemilik

- **"Kuat" hanya berarti lebih besar.** Model kecilnya, Hy4.1 flash, adalah versi yang lebih baru daripada Hy4, dan keduanya dijalankan tanpa penalaran. Situs mengatakannya di kartu E1.
- Karena hasil E1 berbalik, The Reckoning sering menampilkan agen kecil yang lebih baik. Kalimat pembuka The Blind Stall tetap "Your AI just lost you money", sesuai CONTENT. Pertimbangkan apakah masih cocok.
- Syarat OpenCode melarang pengambilan Output secara terprogram dan membatasi pemakaian untuk keperluan internal, sementara dokumentasinya menyediakan API untuk aplikasi. Pemilik memilih menerbitkan rekamannya di GitHub tanpa menunggu kejelasan itu.
- AI Wallet, OpenRouter, serta SSO OpenCode dan ChatGPT belum pernah dicoba dengan akun asli.
- **Jangan menerbitkan dari versi sebelum `.vercelignore` ada.** `vercel deploy` tidak membaca `.gitignore`, jadi `.env.keys` ikut terunggah.
- E2 terputus sekali karena prosesnya dihentikan dari luar, lalu dilanjutkan tanpa kehilangan data.
- `ISSUES.md` berisi empat perilaku pustaka lain yang bisa dilaporkan. Belum ada yang dikirim.
