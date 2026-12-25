# STATUS

Terakhir diperbarui: 25 Desember 2026.

- **Tayang:** <https://quiet-loss.vercel.app>. **Kode:** <https://github.com/Skirja/quiet-loss>. Tiap push ke `main` menerbitkan ulang situsnya.
- **Selesai:** semua ruang, eksperimen E1, E2, dan E4, serta The Lab. Satu-satunya yang dipotong adalah pasangan model kedua di E1.
- **Belum menyala di web tayang:** ruang berdua dan pengiriman jawaban The Blind Stall, karena Supabase Cloud belum disambungkan. Langkahnya di [DEPLOY.md](DEPLOY.md) bagian 2.
- **Belum ada data:** E3, yang membutuhkan jawaban dari 80 orang.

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

## Belum diuji

- AI Wallet, OpenRouter, serta SSO OpenCode dan ChatGPT dengan akun asli. API key OpenCode Go sudah terbukti dengan layanan asli.
- Safari, Firefox, dan ponsel sungguhan.
- API key OpenAI, Gemini, dan Anthropic dengan layanan asli.
- Apakah **Stop** juga menghentikan penyedia di Vercel.

Rincian tiap uji ada di [QA_LOG.md](QA_LOG.md).

## Perlu diingat

- **"Kuat" hanya berarti lebih besar.** Model kecilnya, Hy4.1 flash, adalah versi yang lebih baru daripada Hy4, dan keduanya dijalankan tanpa penalaran. Situs mengatakannya di kartu E1.
- Karena hasil E1 berbalik, The Reckoning sering menampilkan agen kecil yang lebih baik.
- Syarat OpenCode belum jelas soal menerbitkan keluaran model. Kejelasannya belum diminta.
- E2 terputus sekali karena prosesnya dihentikan dari luar, lalu dilanjutkan tanpa kehilangan data.
