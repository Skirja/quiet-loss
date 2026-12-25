# Quiet Loss

*Your AI just lost you money. Can you tell?*

Permainan web yang sekaligus eksperimen. Pengunjung menonton agen AI menawar atas nama mereka, menilai hasilnya, lalu melihat model mana yang bekerja dan berapa yang hilang. Dasarnya dua makalah 2026: [Project Deal](https://www.anthropic.com/features/project-deal) dan [Persuadable Agents](https://neurips.cc/virtual/2026/176559).

**Status:** semua milestone selesai 24 Desember 2026; belum diterbitkan. Lihat [STATUS.md](STATUS.md) dan [DEPLOY.md](DEPLOY.md).

## Dokumen

| Dokumen | Isi |
|---|---|
| [AGENTS.md](../AGENTS.md) | Aturan untuk agen yang mengerjakan. `CLAUDE.md` di akar hanya merujuk ke sini. |
| [RESEARCH.md](RESEARCH.md) | Makalah, hipotesis, rancangan, rumus, kejujuran, anggaran |
| [GDD.md](GDD.md) | Empat ruang, aturan main, pedagang |
| [AI-DESIGN.md](AI-DESIGN.md) | Prompt, bentuk jawaban, tiga cara menjaga batas, pengujian AI |
| [SDD.md](SDD.md) | Kebutuhan, arsitektur, data, ruang berdua, keamanan |
| [UI.md](UI.md) | Tiap layar dan keadaannya |
| [ART-DIRECTION.md](ART-DIRECTION.md) | Panggung, boneka, warna, gerak, suara |
| [CONTENT.md](CONTENT.md) | Semua teks dan 34 barang |
| [ROADMAP.md](ROADMAP.md) | Milestone 24 jam dan syarat selesai |
| [SETUP.md](SETUP.md) | Pemasangan lewat CLI, Supabase lokal, variabel, penerbitan |
| [ACCOUNTS.md](ACCOUNTS.md) | SSO, API key, pilihan model, cache, dan peran AI Connect |
| [PROMPT.md](PROMPT.md) | Perintah kerja lengkap untuk agen yang dipanggil lewat `/goal` |
| [reference/0001_init.sql](reference/0001_init.sql) | Skema basis data yang sudah diuji |

## Memulai

`/goal ikuti semuanya di ai_docs\PROMPT.md menggunakan ultracode`

Persiapan dan cara memantaunya ada di berkas `goal-tensor.md` di Desktop pemilik.

## Keputusan pemilik, 24 Desember 2026

| Topik | Keputusan |
|---|---|
| Situs | SvelteKit |
| Basis data | Supabase, lokal saat pengembangan, cloud disambungkan pemilik di akhir |
| Hosting | Vercel |
| AI untuk uji dan lab | OpenCode Go milik pemilik |
| Akun AI | Semua di dalam web, tanpa program terpisah. SSO OpenCode dan ChatGPT, keduanya juga untuk web tayang; API key untuk lainnya. Tanpa SSO Google dan Claude. |
| Model uji | `hy4-flash`, `deepseek-v4.1-flash`, `kimi-k3.2-flash`, `muse-ember-1.1`; pengunjung bebas memilih dari daftar penyedianya |
| Persetujuan | Ringkasan di tempat memilih akun, tanpa kotak centang |
| Pemasangan | Selalu lewat CLI |
| Cara kerja | Agen ditinggal dengan `/goal` |

## Keputusan bawaan yang belum dikonfirmasi pemilik

| Topik | Bawaan |
|---|---|
| Nama | Quiet Loss |
| Bahasa situs | Inggris |
| Jatah lab | Paling banyak 25% jatah bulanan OpenCode Go |
| Pasangan model | `hy4` dan `hy4-flash` |
| Lisensi | Kode MIT, data CC BY 4.0 |
