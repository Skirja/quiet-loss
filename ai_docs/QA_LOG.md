# QA_LOG

Hasil mencoba sendiri per milestone.

## M0 dan M1

- `pnpm run doctor` dijalankan: Docker hidup, `OPENCODE_GO_API_KEY` ada, Supabase lokal bisa dinyalakan.
- 100.000 permainan acak per mode (`gate`, `split`): nol pelanggaran.
- Versi pertama pembuat permainan acak hanya mencapai sekitar 70 kesepakatan per 25.000 permainan, jadi hampir tidak menguji penjaga. Diperbaiki dengan usulan di sekitar batas; sekarang ada ribuan kesepakatan dan usulan yang ditolak.
- Belum ada layar untuk dimainkan.
