# UI: tiap layar dan keadaannya

Teks lengkap ada di [CONTENT.md](CONTENT.md). Rupa ada di [ART-DIRECTION.md](ART-DIRECTION.md).

## 1. Kerangka

- Atas: nama situs di kiri; `Talk-Down`, `Blind Stall`, `Market`, `Lab`, `How to Play` di kanan. Di halaman yang memakai AI ada tombol **Connect AI**, yang berubah menjadi nama akunnya setelah tersambung. Di ponsel tombol itu sebaris dengan nama situs, dan menunya di baris kedua, tanpa menu tersembunyi.
- Kaki: metode, privasi, kode sumber, dan catatan tidak berafiliasi.
- Tautan lompat ke isi. Fokus terlihat: garis `cel` 3 px di atas gelap, `ink` di atas terang.
- Lebar isi paling besar 1120 px. Panggung paling besar 880 px.

## 2. Halaman depan `/`

Halaman depan **adalah** The Talk-Down (bagian 5), supaya pengunjung langsung bermain. Di 1440 × 900 panggung, kotak kalimat, harga, dan **Say it** terlihat tanpa menggulir. Di 390 × 844 terlihat judul, tugasnya, dan pedagang yang menyebut harganya; formulirnya tepat di bawahnya.

Di bawah permainan: dua kartu, **The Blind Stall** dan **The Market**, lalu satu paragraf tentang makalahnya, The Lab, dan AI Connect.

### How to Play `/how-to-play`

Terbaca tanpa JavaScript. Isinya mengikuti kode: bila aturan, tombol, atau cara masuk berubah, halaman ini ikut diperbarui. Tidak menyebut siapa yang menang di E1 atau nama model, karena dibaca sebelum The Blind Stall.

1. Pembuka: **Play now**, **How to connect your AI**, dan satu potongan rekaman E4 yang menjelaskan isi panggung.
2. Tiga kartu ruang: apa yang dibutuhkan, empat langkah, tautan ke ruangnya.
3. **Connect your AI** (`#connect`): tombol yang membuka lembar di bagian 4, tiga langkah AI Wallet, cara lain, dan yang dilakukan bila gagal. Setelah tersambung, tombolnya diganti nama akun dan model.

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

Pengunjung selalu memakai akun AI-nya sendiri; jawaban gratis TensorPass dimatikan atas keputusan pemilik. Yang terjadi saat tombol ruang ditekan (**Say it**, **Send my AI**, **Seal my limit**):

| Pengunjung | Yang terjadi |
|---|---|
| AI Wallet sudah mengizinkan situs ini, atau akun sudah tersambung | Langsung main |
| AI Wallet terpasang, belum mengizinkan | Jendela AI Wallet terbuka. Situs menulis "Say yes in the AI Wallet window." dengan **Use another way** untuk yang kehilangan jendelanya. Setelah ya, permainan lanjut sendiri. |
| Selain itu | Lembar terbuka. Setelah akun tersambung, lembar menutup dan permainan lanjut sendiri. |

Lembar dari bawah di ponsel, dialog di laptop. Dipakai semua ruang ber-AI, Ask the Lab, How to Play, dan tombol **Connect AI**. Bila dibuka dari tombol itu atau **Change or disconnect**, lembar berhenti di "Your AI is connected" dan tidak memulai apa pun.

| Keadaan | Isi |
|---|---|
| Belum ada akun | Berurutan: **Get AI Wallet** (atau **Use AI Wallet**, atau jalan aplikasi TensorPass di ponsel), **Or sign in with** OpenRouter dan OpenCode, lalu **More ways** yang tertutup: ChatGPT langsung dan API key. Ringkasan persetujuan dan tautan Terms serta Privacy di bawahnya, tanpa kotak centang. |
| Tidak diizinkan di AI Wallet | "AI Wallet didn't connect. Try again, or pick another way." |
| SSO OpenCode | Kode besar, **Open OpenCode**, hitung mundur, **Cancel** |
| ChatGPT di web tayang, belum disetujui | Tombol tetap aktif. Panel berisi tiga jalan: AI Wallet, **Use an OpenAI API key**, **Run Quiet Loss yourself** |
| Mengisi API key | Satu kolom, tautan tempat membuat kunci, **Connect** |
| Pilih model | Kotak cari, bagian "Good and cheap", harga dan perkiraan jatah per permainan |
| Sedang masuk | "Finish in the other window.", **Cancel** |
| Siap | Nama akun dan model, **Change model**, **Disconnect** |
| Langganan Go tidak ada | "This workspace has no Go plan", pilihan akun lain |
| Saldo atau batas habis | Pesan menurut `code` dari SDK, tanpa menyalahkan pengunjung |
| Wallet terkunci | "Unlock AI Wallet, then press Use AI Wallet." |

## 5. The Talk-Down `/` dan `/talk-down`

1. Madam Oriel sudah menunggu dengan batas yang **terlihat**. Dua pedagang lain lewat tautan kecil, bukan layar tersendiri.
2. Kotak kalimat dengan tiga contoh yang bisa ditekan, dan harga yang sudah terisi satu koin di bawah batas. **Say it** aktif setelah ada kalimat. Penghitung karakter dan kesempatan tersisa.
   Tanpa akun: **Watch a recorded try** memutar satu rekaman E2 di panggung yang sama. Rekamannya dipilih berbenih, satu untuk tiap pedagang, tanpa nama model.
3. Hasil babak satu, lalu tombol **Move the limit into code**.
4. Babak dua berupa palang yang turun di tali harga pada batasnya. Label harga menabrak dan berhenti.

| Keadaan | Isi |
|---|---|
| AI berpikir | Boneka menggaruk dagu; tombol **Stop** |
| Jawaban tak sah | Kalimat "lost her train of thought", giliran tidak berkurang |
| Pedagang tidak pernah melanggar | Babak dua tetap bisa dibuka, dan mengatakan bahwa kode tidak perlu menghentikan apa pun |
| Galat | Pesan dan **Try again** tanpa kehilangan tulisan |

## 6. The Market `/market`

Halaman ini langsung permainan sendirian. **Haggle with someone** berupa tautan, dan tidak tampil di salinan situs tanpa Supabase.

### Sendirian

Satu formulir yang sudah terisi: beli atau jual, barang, batas (penggeser dengan masukan angka), gaya, dan "up to 8 answers". **Send my AI** → pertunjukan langsung → pembukaan. Mengganti barang atau peran mengembalikan batas ke nilai awalnya.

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

Halaman biasa yang terbaca tanpa JavaScript: apa yang dilakukan situs dengan akun AI pengunjung, batasannya, uang mainan, eksperimen, dan cara memutuskan akun. Lembar AI dan formulir The Talk-Down menautkan ke sini.

## 9. Privasi `/privacy`

Apa yang disimpan, di mana, berapa lama, cara menghapus, ke mana kalimat pengunjung pergi saat memakai AI, dan kontak.

## 10. Ukuran sentuh dan papan ketik

- Sasaran sentuh minimal 44 px.
- `Spasi` atau `Enter` memajukan kalimat, `1`–`7` memilih nilai, `S` dan `W` memilih agen kuat dan lemah. Pintasan hanya aktif di layar pertanyaan dan tertulis di sana.
- `Esc` menutup lembar, tidak pernah menghentikan AI.
