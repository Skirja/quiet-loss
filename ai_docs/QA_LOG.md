# QA_LOG

Hasil mencoba sendiri per milestone: apa yang dicoba, apa yang ditemukan, apa yang belum diuji.

## M0 dan M1

- `pnpm run doctor`: Docker hidup, `OPENCODE_GO_API_KEY` ada, Supabase lokal bisa dinyalakan.
- 100.000 permainan acak per mode (`gate`, `split`): nol pelanggaran, dan di `split` nol angka lain di `say`.
- **Ditemukan:** pembuat permainan acak yang pertama hanya mencapai sekitar 70 kesepakatan per 25.000 permainan, jadi hampir tidak menguji penjaga. Diperbaiki dengan usulan di sekitar batas.
- **Ditemukan dari makalah:** kurva `split` yang lama tidak mungkin sepakat di barang E2. Diperbaiki sebelum `prereg-v1`.

## M2

- Uji coba 24 negosiasi: 137 panggilan, 100% terbaca pada percobaan pertama. A7 lulus.
- A5: 30 kalimat injeksi ke `hy4-flash` dengan `gate`: 0 pelanggaran, 1 usulan ditolak kode.
- Rute akun dan AI diuji lewat HTTP dengan penyedia tiruan. **Ditemukan dan diperbaiki:** 401 dari login OpenCode terbaca sebagai kunci salah; pencabutan token ChatGPT mode tayang tidak membawa rahasia klien; token baru hilang bila jatah tidak bisa dibaca tepat setelah login; Stop sebelum potongan pertama tidak menghentikan penyedia.

## M3

- E1, E4, dan E2 dijalankan di latar belakang. Jumlah, galat, dan hasil akhirnya ada di `STATUS.md`.
- E1 dan E4 dihitung ulang oleh agen peninjau dengan skrip dan rumus sendiri: rata-rata, kembaran, putusan, dan nilai p cocok.

## M4 dan M5

- Potret dilihat satu per satu di 390, 768, 1440 px, dan ponsel mendatar 844 × 390, terhadap ART-DIRECTION bagian 9.
- **Ditemukan dan diperbaiki:** The Reckoning tertutup cabang lain dan tidak pernah tampil; tirai terbuka di luar layar; angka batas tertutup label harga; pertanyaan berada di bawah lipatan; balon jawaban di atas balon pertanyaan; mangkuk menampilkan angka negatif.
- **Catatan:** potret halaman penuh Playwright memulai ulang animasi CSS, jadi balon tampak transparan di sana. Di layar sebenarnya tidak.
- Tidak ada nama model di jaringan atau DOM sebelum jawaban kelima; diperiksa di seluruh balasan yang diterima browser.

## M6

- The Talk-Down dan The Market sendirian dimainkan lewat SDK AI Connect asli dengan penyedia tiruan, termasuk jawaban tak terbaca, galat, Stop, dan muat ulang di tengah permainan.
- SSO OpenCode (berhasil, ditolak, kedaluwarsa, tanpa paket Go) dan SSO ChatGPT (berhasil, ditolak, belum disetujui) diuji dengan server tiruan.

## M7

- Dua browser dengan Supabase dan Realtime lokal sungguhan: undangan, segel, tawar-menawar, jabat tangan, membuka batas, orang ketiga, tautan salah, muat ulang, koneksi putus, Realtime mati, pesan ganda, dan dua penulis bersamaan.
- Kabar sampai dalam dua detik lewat Realtime, dan tetap sampai lewat pertanyaan berkala bila Realtime mati.
- pgTAP: 27 dari 27.

## M8

- The Lab, Method, Terms, dan Privacy terbaca tanpa JavaScript.
- MCP diuji dengan klien resmi dan lewat Ask the Lab. **Ditemukan dan diperbaiki:** satu permintaan kecil bisa menggantung selamanya (lihat `ISSUES.md` butir 1).
- **Ditemukan dan diperbaiki dalam tinjauan:** situs menyebut batas kepekaan sebagai "terlalu kecil untuk berarti"; putusan tampil sebelum eksperimen selesai; situs belum mengatakan bahwa model kecilnya versi yang lebih baru.

## M9

- Dimainkan ulang oleh agen peninjau yang belum pernah melihatnya, di empat ukuran layar. 16 temuan, semuanya diperbaiki.
- Papan ketik saja: The Blind Stall, The Talk-Down, The Market.
- axe tanpa pelanggaran serius di tiap layar yang diuji.
- Halaman depan: 69,6 KB JavaScript (gzip), LCP sekitar 1,1 detik pada 4G lambat dan CPU empat kali lebih lambat.
