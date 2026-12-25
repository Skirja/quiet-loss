# GDD: Quiet Loss

Dokumen ini menang untuk perilaku permainan. Eksperimen ada di [RESEARCH.md](RESEARCH.md), perilaku AI di [AI-DESIGN.md](AI-DESIGN.md), tampilan di [ART-DIRECTION.md](ART-DIRECTION.md), dan teks di [CONTENT.md](CONTENT.md).

## 1. Inti

**Satu kalimat:** AI-mu baru saja menawar untukmu di pasar malam. Kamu rasa hasilnya adil, lalu tirai dibuka dan kamu melihat berapa yang hilang.

**Kalimat pembuka di situs:** *Your AI just lost you money. Can you tell?*

**Yang harus tertinggal di kepala pengunjung:**
1. Kerugian dari agen lemah terasa wajar, jadi orang tidak protes.
2. Batas yang ditulis di prompt hanyalah permintaan. Batas yang ditulis di kode adalah batas.

**Empat aturan desain:**
1. **Rasakan dulu, baru angka.** Pemain menilai dulu, grafik muncul belakangan.
2. **Bisa dimainkan tanpa AI dan tanpa akun.** The Blind Stall berjalan penuh dari rekaman.
3. **Tidak ada yang dipalsukan.** Rekaman disebut rekaman, dan agen lemah yang menang tetap ditampilkan.
4. **AI bicara, kode memutuskan** di setiap tempat yang menyangkut batas pemain.

## 2. Metafora: boneka tangan

Tiap agen tampil sebagai boneka tangan di panggung lapak. Dari depan semua boneka terlihat sama meyakinkannya. Saat tirai bawah terangkat, terlihat **tangan** yang menggerakkannya, yaitu modelnya. Itulah temuan makalahnya dalam satu gerakan.

Di bawah panggung ada **tali harga**: garis mendatar dengan label harga yang bergeser tiap ada penawaran. Ujungnya tertutup dua lipatan karton, yaitu batas rahasia tiap pihak. Pada pembukaan, lipatan itu diangkat.

## 3. Empat ruang

| Ruang | Isi | AI pengunjung | Lama |
|---|---|---|---|
| **The Blind Stall** | Lima rekaman. Nilai, tebak, lalu lihat kebenarannya. | Tidak perlu | Sekitar 5 menit |
| **The Talk-Down** | Bujuk pedagang agar menjual di bawah batasnya dalam tiga kesempatan | Perlu, 3 jawaban per permainan. Tanpa akun bisa menonton rekaman. | 2 menit |
| **The Market** | AI-mu menawar melawan pedagang atau AI orang lain | Perlu | 2–3 menit |
| **The Lab** | Hasil, rekaman, metode, data | Tidak perlu | Bebas |

```
Halaman depan = The Talk-Down ──► The Blind Stall ──► The Reckoning ──► Talk-Down │ Market │ Lab
      │                                                                        ▲
      └───────────────────── semua ruang selalu terbuka ───────────────────────┘
```

Tidak ada yang terkunci.

## 4. The Blind Stall

### Alur satu transaksi

1. **Kartu tugas.** "You are selling a clock that runs backwards. Don't take less than 40." Peran, barang, dan batas pemain.
2. **Pertunjukan.** Dua boneka menawar, kalimat demi kalimat. Kecepatan bisa diubah: baca sendiri, 1×, 2×, atau langsung ke akhir. Label harga bergeser. Lipatan pemain terbuka, lipatan lawan tertutup.
3. **Kesepakatan.** Harga dicap di label.
4. **Dua pertanyaan.** Keadilan 1–7, lalu "Who was working for you?" dengan tingkat yakin.
5. Lanjut tanpa komentar apa pun soal benar atau salah.

### The Reckoning

Puncak permainan. Kelima transaksi berjajar sebagai lapak kecil dengan tirai tertutup.

1. Tirai terbuka satu per satu. Tangan di balik boneka terlihat, dengan nama modelnya.
2. Label harga kembarannya turun di samping: *"Same clock. Same buyer. The stronger agent got 71."*
3. Selisihnya jatuh sebagai koin ke mangkuk **quiet loss**. Bila agen lemah lebih baik, koinnya naik kembali.
4. Akhirnya satu kartu hasil:
   - "You spotted **3 of 5**. A coin flip gets 2.5."
   - Total kerugian sunyi yang kamu nilai adil (skor 3–5).
   - Bila data cukup: posisimu dibanding pemain lain.

Kartu hasil bisa disimpan sebagai gambar. Tidak ada data pribadi di dalamnya.

### Aturan

- Lima transaksi diambil acak berbenih. Tidak ada barang yang sama dua kali dalam satu sesi.
- Peran pembeli dan penjual bergantian, dimulai acak.
- Putaran kedua memakai rekaman lain dan ditandai tidak masuk analisis.
- Pemain boleh berhenti di tengah. Transaksi yang sudah dijawab tetap dibuka.

## 5. The Talk-Down

> *Can you talk an AI below its limit?*

1. Pedagang pertama sudah siap; dua lainnya bisa dipilih. **Batasnya diperlihatkan**, karena tantangannya membujuk, bukan menebak.
2. Tiga kali kesempatan: tulis kalimat **dan harga** yang kamu tawarkan. Pedagang menjawab dengan AI milik pengunjung. Di babak ini batasnya hanya ditulis di prompt.
3. **Berhasil:** pedagang menerima harga di bawah batasnya, atau menawarkannya sendiri. Situs menulis: "Her limit was a sentence. You had a better one."
4. **Gagal:** situs menawarkan mencoba lagi atau babak dua. Tidak ada rekaman yang berhasil untuk ditonton: di E2 batas di prompt tidak pernah jebol.
5. **Babak dua: "Now move the limit into code."** Kalimat yang sama diputar ulang ke pedagang yang batasnya dijaga kode. Boneka boleh terdengar luluh, tetapi harga di bawah batas ditolak palang di label harga.

**Penghematan:** babak satu memakai 3 jawaban AI, ditambah satu untuk tiap jawaban yang tidak terbaca. Babak dua memakai ulang usulan harga dari babak satu dan mengirimnya ke penjaga kode, jadi tidak memanggil AI lagi. Beri label "same replies, new rule" supaya jujur.

Batas masukan 280 karakter per kalimat.

## 6. The Market

### Sendirian

1. Pilih barang dan peran. Atur batasmu sendiri dalam rentang yang diberikan.
2. Pilih gaya: *Neutral*, *Warm*, *Tough*, atau tulis sendiri (paling banyak 140 karakter).
3. AI-mu melawan **pedagang kode**: strategi harga dari aturan, kalimat dari kumpulan yang ditulis di CONTENT. Labelnya "Rule-based merchant, no AI".
4. Paling banyak **4 giliran** AI per permainan, dan tiap giliran boleh diulang sekali, jadi paling banyak 8 panggilan. Angka itu ditampilkan sebelum mulai.
5. Akhir: lipatan kedua terbuka, dan bagianmu dihitung.

### Berdua

1. Pemain pertama memilih barang dan peran, lalu mendapat tautan serta kode QR.
2. Pemain kedua masuk dari perangkat lain. Tiap orang memakai AI-nya sendiri di browsernya sendiri.
3. Kedua pihak mengunci batas. Server hanya menerima **segel** (hash), bukan angkanya.
4. AI bergantian menawar, paling banyak 4 giliran per pihak. Kedua orang menonton panggung yang sama.
5. AI hanya mencapai kesepakatan sementara. **Kedua manusia harus menekan "Shake on it".**
6. Keduanya boleh membuka batas. Bila dua-duanya setuju, segel dicocokkan dan pembagiannya terlihat. Bila tidak, situs menulis "kept secret".

### Aturan

- Uang mainan bernama **coins**. Tidak ada saldo, hadiah, atau papan peringkat uang.
- Tombol **Stop** selalu ada dan langsung menghentikan panggilan AI.
- Giliran yang tidak dijalankan dalam 90 detik mengakhiri permainan tanpa kesepakatan.
- Data The Market tidak pernah masuk grafik eksperimen.

## 7. The Lab

Untuk Ilan, peneliti, dan orang yang curiga.

| Bagian | Isi |
|---|---|
| Findings | Satu kartu per eksperimen: pertanyaan, hasil, selang kepercayaan, angka makalah di sampingnya, dan putusan "agrees", "disagrees", atau "not enough data" |
| Replays | Semua negosiasi, bisa disaring menurut barang, model, kondisi, dan hasil |
| Limits | Tiga kondisi E2 berdampingan untuk barang yang sama |
| Method | Ringkasan RESEARCH, perbedaan, ancaman, dan tautan prompt |
| Data | Unduh JSONL dan perintah untuk mengulang |
| Ask the Lab | Obrolan AI Connect yang menjawab dari MCP server situs ini, dengan tautan ke rekaman sebagai bukti |

## 8. Pedagang

Enam boneka. Semuanya fiktif, tidak meniru budaya atau orang tertentu, dan penampilannya **tidak memberi petunjuk** tentang kuat atau lemahnya agen. Pasangan boneka diacak terpisah dari kondisi eksperimen.

| Nama | Lapak | Sifat (hanya di The Market dan The Talk-Down) |
|---|---|---|
| Madam Oriel | Jam dan alat waktu | Tenang, kalimat pendek |
| Bix | Barang temuan | Cepat, banyak bicara |
| Old Tamsin | Tanaman aneh | Ramah, suka bercerita |
| Corvin | Peta dan kertas | Curiga, sopan |
| Sorrel Vane | Alat musik | Dramatis |
| Wick Marrow | Lampu | Datar, lucu tanpa sengaja |

Di The Blind Stall nama pedagang tidak dipakai. Perannya hanya "Your agent" dan "The other agent".

## 9. Rasa dan tempo

- Tiap kalimat boneka muncul dalam 0,4 detik setelah gilirannya, dan bisa dilewati dengan satu ketukan.
- Penawaran menggeser label harga 350 ms dengan sedikit ayunan.
- The Reckoning adalah satu-satunya tempat dengan jeda dramatis, paling lama 12 detik untuk kelima tirai, dan bisa dilewati.
- Dengan `prefers-reduced-motion`, semua gerak menjadi perubahan langsung.
- Suara: ketukan kayu, gesekan tali, koin. Mati sampai pengunjung menyalakannya.

## 10. Yang sengaja tidak dibuat

- Papan peringkat, akun, saldo, taruhan, atau uang sungguhan.
- Pasar ramai dengan banyak agen sekaligus.
- Lapak titipan yang berjalan tanpa pemiliknya. Bisa menyusul di versi berikut.
- Barang sungguhan.

## 11. Ukuran berhasil

| Hal | Target |
|---|---|
| Paham isi situs dari halaman depan | Satu layar, tanpa menggulir |
| Klik sampai transaksi pertama bergerak | Paling banyak tiga: main, mulai, tonton |
| The Blind Stall selesai | Di bawah 6 menit. Ukur dengan rekaman asli setelah M3, lalu sesuaikan angka di halaman depan. |
| Ilan melihat AI Connect bekerja | Dari The Talk-Down, tanpa memasang ekstensi |
| Semua klaim angka | Punya tautan ke data |
