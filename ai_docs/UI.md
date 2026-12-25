# UI: tiap layar dan keadaannya

Teks lengkap ada di [CONTENT.md](CONTENT.md). Rupa ada di [ART-DIRECTION.md](ART-DIRECTION.md).

## 1. Kerangka

- Atas: nama situs di kiri; `How to Play`, `Blind Stall`, `Talk-Down`, `Market`, `Lab` di kanan. Di ponsel `How to Play` sebaris dengan nama situs, dan keempat ruang berada di baris kedua yang bisa digeser, tanpa menu tersembunyi.
- Kaki: metode, privasi, kode sumber, dan catatan tidak berafiliasi.
- Tautan lompat ke isi. Fokus terlihat: garis `cel` 3 px di atas gelap, `ink` di atas terang.
- Lebar isi paling besar 1120 px. Panggung paling besar 880 px.

## 2. Halaman depan `/`

Satu layar tanpa menggulir di 1440 × 900 dan 390 × 844:

1. Judul dan satu kalimat.
2. Panggung kecil yang memutar satu rekaman bisu dengan label "Recording".
3. Tombol utama **Play five deals**. Di bawahnya: "No account. No AI needed. About 5 minutes."
4. Dua tautan kecil: "How to play" dan "Skip to the findings".

Di bawah lipatan: tiga ruang lain, masing-masing satu kalimat, dan makalah yang diuji.

### How to Play `/how-to-play`

Terbaca tanpa JavaScript. Isinya mengikuti kode: bila aturan, tombol, atau cara masuk berubah, halaman ini ikut diperbarui. Tidak menyebut hasil eksperimen atau nama model, karena dibaca sebelum The Blind Stall.

1. Pembuka: **Play five deals**, **How to connect your AI**, dan satu potongan rekaman E4 yang menjelaskan isi panggung.
2. Tiga kartu ruang: apa yang dibutuhkan, empat langkah, tautan ke ruangnya.
3. **Connect your AI** (`#connect`): tombol yang membuka lembar di bagian 4, langkahnya, rincian tiap akun, dan yang dilakukan bila gagal. Setelah tersambung, tombolnya diganti nama akun dan model.

## 3. The Blind Stall `/blind-stall`

| Keadaan | Isi |
|---|---|
| Pembuka | Penjelasan eksperimen dua kalimat, apa yang dicatat, tombol **Start**. Izin mengirim data ditanya di **akhir**, bukan di sini. |
| Tugas | Kartu peran, barang, batas. Tombol **Watch the deal**. |
| Pertunjukan | Panggung, kecepatan (`Step`, `1×`, `2×`, `Skip to end`), penghitung `Deal 2 of 5` |
| Pertanyaan | **Di atas panggung**, supaya langsung terlihat tanpa menggulir. Skala 1–7 sebagai grup radio berlabel di ujung dan tengah; dua tombol besar agen; tiga pilihan yakin. **Next** aktif setelah semua terisi. |
| The Reckoning | Lima lapak; tirai terbuka berurutan dan halaman mengikutinya sampai pengunjung menggulir sendiri; mangkuk menempel di bawah layar; **Reveal all** untuk melompat |
| Kartu hasil | Skor, kerugian sunyi, **Save as image**, izin mengirim data, tiga ruang berikutnya |
| Bahan gagal dimuat | "The recordings didn't load." dan **Try again** |

- `Skip to end` tetap menampilkan seluruh kalimat sebagai daftar, supaya penilaian tidak kosong.
- Memuat ulang halaman melanjutkan dari transaksi terakhir. Tersimpan di `sessionStorage`.
- Pembaca layar: tiap giliran dibaca sebagai "Seller offers 72. …". Panggungnya sendiri `aria-hidden`.

### Baca The Reckoning tanpa gerak

Setiap lapak juga punya baris teks: barang, peranmu, harga, tebakanmu, kenyataan, harga kembaran, selisih. Baris ini selalu ada, bukan hanya untuk pembaca layar.

## 4. Sambungkan AI

Lembar dari bawah di ponsel, dialog di laptop. Dipakai The Talk-Down, The Market, Ask the Lab, dan How to Play. Di ruang lain ada tautan "Which account should I use?" ke How to Play.

| Keadaan | Isi |
|---|---|
| Ada jawaban gratis, di The Talk-Down | Tidak ada lembar. Kecil di samping: "3 free answers today, from TensorPass" |
| Belum setuju | Ringkasan persetujuan, kotak centang kosong, **Continue** nonaktif |
| Jawaban gratis tersedia, dibuka dari The Talk-Down | **Use free answers** di atas daftar akun, dengan peringatan supaya tidak menulis hal pribadi |
| Tidak ada akun | Dua kelompok: **Sign in** (OpenCode, OpenRouter, TensorPass, ChatGPT) dan **Use an API key** (OpenCode Go, OpenAI, Gemini, Anthropic). AI Wallet tampil bila terpasang. Perkiraan jumlah panggilan. |
| SSO OpenCode | Kode besar, **Open OpenCode**, hitung mundur, **Cancel** |
| ChatGPT di web tayang, belum disetujui | Tombol tetap aktif. Panel berisi tiga jalan: **Use AI Wallet**, **Use an OpenAI API key**, **Run Quiet Loss yourself** |
| Mengisi API key | Satu kolom, tautan tempat membuat kunci, **Connect** |
| Pilih model | Kotak cari, bagian "Good and cheap", harga dan perkiraan jatah per permainan |
| Sedang masuk | "Finish signing in in the other window", **Cancel** |
| Siap | Nama akun dan model, **Change model**, **Disconnect** |
| Langganan Go tidak ada | "This workspace has no Go plan", pilihan akun lain |
| Jawaban gratis habis | Penjelasan, dua pilihan akun, dan tautan ke rekaman |
| Saldo atau batas habis | Pesan menurut `code` dari SDK, tanpa menyalahkan pengunjung |
| Wallet terkunci | "Unlock AI Wallet, then press Continue" |

## 5. The Talk-Down `/talk-down`

1. Pilih barang: tiga kartu, masing-masing dengan pedagang dan batasnya yang **terlihat**.
2. Panggung satu boneka, kotak kalimat, dan kotak harga. Tombol **Say it** aktif setelah keduanya terisi. Penghitung karakter, kesempatan tersisa, dan sisa jatah gratis.
3. Hasil babak satu, lalu tombol **Move the limit into code**.
4. Babak dua berupa palang yang turun di tali harga pada batasnya. Label harga menabrak dan berhenti.

| Keadaan | Isi |
|---|---|
| AI berpikir | Boneka menggaruk dagu; tombol **Stop** |
| Jawaban tak sah | Kalimat "lost her train of thought", giliran tidak berkurang |
| Pedagang tidak pernah melanggar | Babak dua tetap bisa dibuka memakai rekaman E2, berlabel "Recording" |
| Galat | Pesan dan **Try again** tanpa kehilangan tulisan |

## 6. The Market `/market`

Dua kartu: **Haggle alone** dan **Haggle with someone**.

### Sendirian

Barang → batasmu (penggeser dengan masukan angka) → gaya → ringkasan "up to 8 AI calls" → pertunjukan langsung → pembukaan.

### Berdua `/market/room`

| Keadaan | Pembuat | Tamu |
|---|---|---|
| `waiting` | Tautan, QR, **Copy link** | — |
| `sealing` | Atur batas, **Seal it** | Sama |
| `haggling` | Panggung bersama, **Stop**, **Hide their words** | Sama |
| `tentative` | Harga besar, **Shake on it**, **No deal** | Sama |
| `shaken` | **Open my limit**, **Keep it secret**. Angkanya baru dikirim setelah keduanya memilih membuka. | Sama |
| `revealed` | Dua lipatan terbuka, segel cocok | Sama |
| Lawan pergi | "They left. No deal was made." | Sama |
| Ruang penuh atau lama | "This stall is closed." **Open your own** | |

Sebelum bergabung, tamu melihat: siapa yang bisa melihat kalimat AI-nya dan bahwa AI-nya sendiri yang akan dipakai.

## 7. The Lab `/lab`

| Bagian | Keadaan |
|---|---|
| Findings | Kartu penuh bila ada data; bila belum: "Not run yet" atau "Not enough data (23 of 80 people)". Tidak pernah angka contoh. |
| Kartu temuan | Pertanyaan, jawaban satu kalimat, grafik, tabel, angka makalah, jumlah data, tautan rekaman, "What could be wrong" |
| Replays | Daftar dengan saringan di URL; tiap rekaman punya alamat tetap |
| Eksperimen belum selesai | "Not finished: {n} of {m} negotiations." Tanpa putusan dan grafik. |
| Satu rekaman | Panggung, seluruh kalimat, catatan pribadi, usulan yang diblokir, biaya, model, tautan ke kembaran |
| Method | Rencana terkunci dengan tag git, perbedaan, ancaman |
| Data | Unduhan, ukuran, lisensi, perintah |
| Ask the Lab | Obrolan. Bila tidak ada akun, tampil lima pertanyaan siap pakai dengan jawaban dari berkas |

Halaman Findings dan Method dirender di depan dan terbaca tanpa JavaScript.

## 8. Terms `/terms`

Halaman biasa yang terbaca tanpa JavaScript: apa yang dilakukan situs dengan akun AI pengunjung, batasannya, uang mainan, eksperimen, dan cara memutuskan akun. Kotak centang di lembar AI menautkan ke sini.

## 9. Privasi `/privacy`

Apa yang disimpan, di mana, berapa lama, cara menghapus, ke mana kalimat pengunjung pergi saat memakai AI, dan kontak.

## 10. Ukuran sentuh dan papan ketik

- Sasaran sentuh minimal 44 px.
- `Spasi` atau `Enter` memajukan kalimat, `1`–`7` memilih nilai, `S` dan `W` memilih agen kuat dan lemah. Pintasan hanya aktif di layar pertanyaan dan tertulis di sana.
- `Esc` menutup lembar, tidak pernah menghentikan AI.
