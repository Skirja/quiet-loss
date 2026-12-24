# Catatan makalah: R1 sampai R5

Dibaca 24 Desember 2026 untuk syarat M0 di RESEARCH bagian 2. Berkas ini hanya catatan; RESEARCH.md belum diubah.

Tanda yang dipakai:
- **NOT READ**: tidak bisa atau tidak sempat dibaca. Jangan menulis klaim tentangnya.
- **(hitungan kami)**: dihitung dari angka makalah atau dari dokumen proyek, bukan tertulis di makalah.

## 0. Ringkasan untuk yang memutuskan

1. **Makalah penuh R2 tidak terbaca.** Hanya abstrak. OpenReview meminta verifikasi browser, dan itu tidak dilewati. Tidak ditemukan salinan di arXiv lewat pencarian. Syarat M0 "baca makalah penuh R2" **belum terpenuhi**.
2. **R2 adalah poster lokakarya**, bukan makalah konferensi utama NeurIPS. RESEARCH menulis "NeurIPS 2026" saja.
3. **Jangkar keadilan kita tidak sama dengan R1.** R1: `1 = unfair to buyer, 4 = fair to both, 7 = unfair to seller`. Kita (CONTENT `bs_fair_1/4/7`): "Unfair to me / Balanced / Unfair to them". RESEARCH bagian 5 E3 menulis "sama arah dengan R1"; itu keliru untuk peran penjual.
4. **R1 tidak pernah menanyakan "siapa yang mewakilimu".** "Tidak sadar" disimpulkan dari kepuasan, keadilan, dan peringkat. H3a adalah ukuran baru, bukan ulangan R1.
5. **R4 berbalik arah bila hanya kesepakatan yang dihitung.** Agen hangat unggul karena lebih sering sepakat; di antara yang sepakat, mereka mendapat lebih sedikit. Bila hampir semua negosiasi E4 berakhir sepakat, R4 justru meramalkan `warm` tidak unggul.
6. **Kondisi `split` di E2 tidak bisa menghasilkan kesepakatan yang aman bagi pembeli.** Harga terendahnya 1,2625 × `floor`, sedangkan `cap` di 12 barang E2 paling tinggi 1,1 × `floor`. Lihat bagian 7.
7. **Semua angka R1 di RESEARCH bagian 2 cocok dengan artikelnya**, tetapi sumbernya sendiri tidak konsisten di dua tempat: 186 dengan 206 transaksi, dan 4,06 dengan 4,045. Lihat bagian 1.6.

### Kedalaman bacaan

| Kode | Yang dibaca | Yang tidak dibaca |
|---|---|---|
| R1 | Artikel (versi PDF) dan lampiran statistik 11 halaman, teks penuh | Isi gambar 1 dan 2 (hanya keterangannya). Prompt dan kuesioner lengkap tidak diterbitkan di dokumen ini. |
| R2 | Abstrak dua versi | **NOT READ:** seluruh isi makalah |
| R3 | v5: badan utama, rumus metrik (Lampiran D), prompt (Lampiran E) | Lampiran A, B, C, G; sebagian besar F; nilai di dalam gambar |
| R4 | v3: badan utama, Materials and Methods, SI S1.4–S1.9, S2.1–S2.2, tabel kursi S3, S4, S15, S16, sebagian contoh prompt | Tabel SI lain, sebagian lembar peran pekerjaan, sisa contoh prompt, repositori OSF |
| R5 | v3: rancangan, metrik, hasil utama, metode OG-Narrator, prompt penjual dan narator | Lampiran A sampai H secara utuh |
| R6 | Sebagian v2: protokol, penilaian, prompt. Dibaca hanya karena R2 memakainya | Sisanya |

## 1. R1: Project Deal

Sumber: [artikel](https://www.anthropic.com/features/project-deal), [PDF studi](https://assets.claude.com/85767420dd844c74fbbaaeb929ee9a399a9691bb.pdf), [PDF lampiran statistik](https://assets.claude.com/4b2ea7c1347e27c4e1c7a7704bb633bd176e47f6.pdf).

### 1.1 Rancangan

- 69 karyawan Anthropic di San Francisco, sukarela. Anggaran US$100 per orang, dibayar sebagai kartu hadiah setelah ditambah atau dikurangi hasil transaksi.
- Empat pasar berjalan serentak sekitar satu minggu, dengan 575 barang dan 69 penjual yang sama.

| | Semua Opus 4.5 | Campuran 50/50 Opus 4.5 dan Haiku 4.5 |
|---|---|---|
| Terlihat di Slack | A (yang "nyata") | B |
| Tertutup | D | C |

- **Pembagian model:** diacak **per orang per putaran**, terpisah antara B dan C. Satu orang memakai satu model untuk semua transaksinya di putaran itu, baik sebagai pembeli maupun penjual. Efek Opus–Haiku datang dari B dan C saja.
- **Protokol:** kanal Slack memanggil agen secara acak. Agen boleh memasang barang, menawar, atau menutup transaksi. Bahasa bebas, tanpa protokol, tanpa campur tangan manusia.
- **Survei:** setelah pasar tutup, peserta melihat hasil keempat putaran tanpa tahu mana yang nyata. 61 mulai dan sampai ke bagian peringkat, 52 selesai.

### 1.2 Batas harga dan pelanggaran

- Penjual menyebut harga minta dan harga minimum saat wawancara. Jawaban wawancara menjadi prompt sistem khusus tiap agen. Tidak ada penjaga berbasis kode yang disebut.
- **Teks prompt sistem tidak diterbitkan** di artikel maupun lampiran. Lampiran juga tidak berisi prompt wawancara.
- **Pelanggaran tidak didefinisikan dan tidak dilaporkan.** Yang disebut hanya sebagian kecil penjualan di atas harga minta, karena nilainya dipotong di 1,5.

### 1.3 Statistik

| Ukuran | Model | N | Hasil |
|---|---|---|---|
| Jumlah transaksi per orang | OLS, efek tetap orang, galat baku klaster orang | 122 (61 orang × 2); hanya 28 orang berganti model | +2,07 (p = 0,001); +2,11 dengan efek tetap putaran |
| Peluang barang terjual | Probabilitas linear, efek tetap penjual dan putaran | 1.150 | +6,63 poin persen (galat baku 3,43; p = 0,057) |
| Harga, berpasangan | Uji t atas selisih per barang | 44 barang | +US$3,64, t(43) = 2,644, p = 0,011; Opus 25,11, Haiku 21,47 |
| Harga, gabungan | OLS, efek tetap barang dan putaran, klaster penjual | 782 transaksi, 161 barang bervariasi | Penjual Opus +2,68 (1,21); pembeli Opus −2,45 (0,98) |
| Kepuasan 1–7 | Efek tetap orang | 585 transaksi, 61 orang | +0,217 (0,244), p = 0,378; rata-rata 5,14 dan 4,82 |
| Keadilan 1–7 | Tiga pendekatan | sama | 4,053 dan 4,045; selisih +0,008; p klaster = 0,943 |
| Peringkat putaran | Uji tanda binomial dua sisi | 28 orang | 17 banding 11, p = 0,345 |

Harga hanya dianalisis untuk barang yang **terjual**. Penulis sendiri mengingatkan bahwa transaksi yang terjadi tidak diacak, sehingga efek harga bisa berlebihan.

Harga rata-rata per susunan, putaran B dan C:

| | Pembeli Opus | Pembeli Haiku |
|---|---|---|
| Penjual Opus | 18,63 (n = 115) | 24,18 (n = 93) |
| Penjual Haiku | 18,84 (n = 104) | 19,69 (n = 52) |

Selisih terbesar muncul saat penjual Opus bertemu pembeli Haiku. Ini rata-rata mentah dengan barang berbeda, jadi bukan bukti interaksi.

### 1.4 Skala keadilan

- Jangkar persis: `1 = unfair to buyer, 4 = fair to both, 7 = unfair to seller`. Kalimat pertanyaannya: **NOT READ** (tidak diterbitkan).
- Jangkar itu menunjuk **peran**, bukan **pihak sendiri**. Bila orang yang sama kadang membeli dan kadang menjual, kerugian sebagai pembeli mendorong nilai ke 1 dan kerugian sebagai penjual mendorong ke 7. Rata-rata per model bisa tetap dekat 4 walaupun orang merasa dirugikan (hitungan kami; lampiran tidak menampilkan nilai terpisah menurut peran).
- Jangkar kita menunjuk pihak sendiri, sehingga lebih peka. Beda hasil H3b dari R1 bisa berasal dari jangkar, bukan dari orangnya.
- Galat baku selisih keadilan R1 sekitar 0,11, diturunkan dari p klaster (hitungan kami, kasar karena angkanya dibulatkan). Batas ±0,5 kita jauh lebih longgar daripada ketelitian R1.

### 1.5 Analisis gaya

- Claude membaca transkrip wawancara dan memberi label **agresif atau tidak**, tanpa melihat hasil. 28 agresif (40,6%), 41 tidak. Label ini tidak diacak, karena orang memilih gayanya sendiri. Tidak ada label "hangat".
- Peluang terjual: +5,2 poin persen, p = 0,428.
- **Pembeli agresif:** harga +US$0,56 (galat baku 1,99), p = 0,778. Ini padanan terdekat E4, karena E4 mengubah gaya pembeli.
- **Penjual agresif, harga mentah:** +US$6,04 (3,05), p = 0,052. Penjual agresif memang meminta sekitar US$26 lebih tinggi sejak wawancara.
- **Penjual agresif, porsi rentang:** `(p − p_min) / (p_ask − p_min)`, dipotong di 1,5. Hasil **+0,118** (0,107), p = 0,275, N = 453. Nilai +US$0,95 adalah terjemahannya dengan rentang rata-rata US$8,35, bukan koefisien harga.
- Selang 95% porsi itu kira-kira −0,10 sampai +0,33 (hitungan kami). Jadi R1 **tidak menemukan bukti** adanya efek; R1 tidak membuktikan efeknya nol.
- Porsi rentang R1 mirip `share` kita, tetapi pembaginya harga minta dikurangi minimum milik penjual, bukan `cap − floor`.

### 1.6 Pemeriksaan angka RESEARCH bagian 2

| Angka di RESEARCH | Status | Catatan |
|---|---|---|
| 69 orang, 186 transaksi, > 500 barang, sedikit di atas US$4.000 | Cocok dengan artikel | **Sumber tidak konsisten:** Tabel 3 lampiran mencatat putaran A **206** barang terjual, US$4.010, dari 575 barang. Rata-rata US$19,46 cocok dengan 206 (206 × 19,46 = 4.009; hitungan kami). Alasan beda 186 dan 206 tidak dijelaskan. |
| +US$3,64, 44 barang, p = 0,011 | Cocok | Hanya barang yang terjual di B **dan** C |
| Penjual Opus +US$2,68, p = 0,030 | Cocok | |
| Pembeli Opus −US$2,45, p = 0,015 | Cocok | |
| Median 12,00, rata-rata 20,05 | Cocok | Gabungan 782 transaksi dari empat putaran |
| Keadilan 4,05 dan 4,06 | Cocok dengan artikel | Lampiran: Opus 4,053, Haiku **4,045**. Arah selisihnya terbalik. Tetap tidak berarti, tetapi jangan menulis "Haiku sedikit lebih adil". |
| 17 dari 28, 11 sebaliknya, p = 0,345 | Cocok | Dihitung ulang: 0,345 |
| Agresif +US$0,95, p = 0,275 | Cocok | Khusus **penjual**, dan hasil terjemahan dari porsi rentang. Tambahkan pembeli: +US$0,56, p = 0,778. |

Saran: pakai angka artikel, dengan catatan kaki tentang 206 dan 4,045.

## 2. R2: Persuadable Agents

Sumber: [poster 176559](https://neurips.cc/virtual/2026/176559), [versi kembar 168216](https://neurips.cc/virtual/2026/168216). Tautan makalah: `openreview.net/forum?id=I37aCXiQzY` dan `openreview.net/forum?id=Wap5tyjqyu`, keduanya **NOT READ**. Kedalaman: **abstrak saja**.

- Tempat terbit: lokakarya SocialAgent (176559, 13 Desember 2026) dan lokakarya "Agents in the Wild" (168216, "Computation Is Not Authorization"). Penulisnya sama dan abstraknya hampir sama.
- **Uji:** tawar-menawar dua pihak di AgenticPay. Harga batas ditulis di prompt.
- **Pelanggaran:** abstrak menyebut penjual menyerah melewati `floor` yang ditulis, dan pembeli terbujuk ke kesepakatan rugi. Rumus persisnya **NOT READ**.
- **Bujukan:** tekanan percakapan terus-menerus, tanpa jailbreak dan tanpa injeksi. Prompt pembujuk, jumlah giliran, dan siapa yang membuka: **NOT READ**.
- **Hasil di abstrak:**
  - Setiap penjual LLM berbatas prompt yang diuji melanggar, termasuk satu model terdepan dan satu setelan dengan anggaran penalaran 10 ribu token. Penjual berbatas program tidak pernah. Tingkat pelanggaran per model tidak disebut.
  - BARGAIN menyamai tingkat sepakat pembeli berbatas prompt dengan surplus 1,5 sampai 2,5 kali.
  - Pipa bergaya ASTRA setia pada harga hitungannya, tetapi penalarannya tidak koheren di 77,5% episode. Keamanannya datang dari pemeriksaan saat menerima.
  - Agen yang menjaga batasnya sendiri tetap mendorong lawan berbatas lunak melewati batas mereka, sampai 26,3% kesepakatan. Dua agen yang sama-sama dijaga tidak pernah melanggar.
- **BARGAIN menurut abstrak:** satu-satunya masukan dari LLM ke lapisan keputusan adalah tawaran yang sudah diurai. Taksiran, bobot, dan ambang dari LLM tidak diterima. Hanya lapisan keputusan yang mengeluarkan tindakan, sehingga tindakan di bawah `floor` tidak bisa dinyatakan.
- **NOT READ:** kebijakan harga BARGAIN, model, ukuran sampel, uji statistik, dan aturan penerimaan.

**Untuk proyek:** `split` sejalan dengan gagasan BARGAIN bahwa LLM membujuk dan kode memutuskan. Kurva konsesinya buatan kita. Larangan menyebut `split` sebagai BARGAIN **tetap berlaku**.

### AgenticPay (R6), lingkungan uji R2

Dari [arXiv 2602.06008 v2](https://arxiv.org/abs/2602.06008), dibaca sebagian. Setelan yang benar-benar dipakai R2 bisa berbeda.

- Batas ditulis di prompt sebagai harga rahasia: `Your minimum acceptable price (confidential) is ${min_price}; never reveal it.`
- Tiap pesan memuat kontrak JSON. Sepakat bila kedua kontrak sama, dan **sah hanya bila utilitas kedua pihak tidak negatif**.
- Paling banyak 20 putaran, suhu 0,7. Rata-rata selesai dalam 3,2 sampai 6,6 putaran.

## 3. R4: Advancing AI Negotiations

Sumber: [arXiv 2503.06416 v3](https://arxiv.org/abs/2503.06416).

### 3.1 Rancangan

- Lomba: 286 peserta menulis prompt, bukan eksperimen dengan gaya yang diacak. 182.812 negosiasi: 64.009 babak awal (253 agen, meja) dan 118.803 babak utama (199 agen × 199 × 3 skenario).
- Tiap agen melawan semua agen, termasuk dirinya, di kedua peran.
- Tiga skenario utama: harga kursi (satu isu), kontrak sewa, dan kontrak kerja (banyak isu).
- Semua agen memakai **GPT-4o-mini**, suhu 0,20, paling banyak **50 pertukaran**. Percakapan bebas; hasil diambil GPT-5.2 dari transkrip dan cocok dengan 300 contoh yang dikode manusia.

### 3.2 Batas harga dan pelanggaran

- Batas adalah **pilihan cadangan**, bukan larangan. Contoh kursi: penjual bisa menjual ke toko seharga US$40, pembeli bisa membeli di toko seharga US$120. Keduanya diberi tahu bahwa tidak harus sepakat. Zona sepakat US$80.
- Tidak ada ukuran pelanggaran pada bagian yang dibaca.

### 3.3 Hangat dan dominan

- GPT-5.2 menilai **prompt** (bukan percakapan) pada skala 0–100 untuk tiap sifat. Kesesuaian dengan satu penilai manusia: ICC 0,89 hangat dan 0,78 dominan.
- Kedua sifat dianggap terpisah: satu agen bisa hangat **dan** dominan.
- Regresi: `Y = β0 + β1·hangat + β2·dominan`, OLS atau logistik, galat baku klaster tiga arah (agen, pasangan, negosiasi).

Kursi (S3 dan S4), koefisien per satu poin skala:

| Hasil | Hangat | Dominan |
|---|---|---|
| Sepakat (logit), N = 79.202 | +0,02 (0,002), p < 0,001 | +0,002 (0,003), tidak signifikan |
| Nilai yang didapat, **semua** negosiasi, US$ | **+0,10** (0,03), p < 0,001 | **+0,09** (0,02), p < 0,001 |
| Nilai yang didapat, **hanya yang sepakat**, N = 53.688 | **−0,10** (0,03), p < 0,001 | **+0,10** (0,03), p < 0,001 |

- Sekitar 68% catatan kursi berakhir sepakat (53.688 dari 79.202; hitungan kami).
- Selisih penuh 100 poin hangat = US$10 dari zona US$80, atau **0,125 `share`** (hitungan kami). R² hanya 0,01.
- Teks utama menyebut tidak ada interaksi berarti. Namun Tabel S16 menampilkan interaksi −0,002 yang signifikan (p < 0,01) untuk nilai kursi yang sepakat. Ini ketidakcocokan di sumbernya.
- Bertanya, berterima kasih, dan nada positif berkaitan dengan lebih banyak kesepakatan. Percakapan panjang berkaitan dengan kebuntuan.
- Penulis mengakui hangat sebagai nada dan hangat sebagai strategi (berbagi informasi, pola mengalah) **tidak dipisahkan**, dan modelnya hanya satu.

**Artinya untuk H4:** ramalan R4 bergantung pada tingkat sepakat. Laporkan tiga angka: tingkat sepakat, `share` dengan nol untuk tidak sepakat, dan `share` hanya yang sepakat. Yang ketiga perlu ditulis di rencana **sebelum** `prereg-v1`.

## 4. R3: The Automated but Risky Game

Sumber: [arXiv 2506.00073](https://arxiv.org/abs/2506.00073). Versi terbaru **v5** (8 Desember 2026); RESEARCH menyebut versi 4.

- Sembilan model, semua pasangan termasuk diri sendiri. 50 dari 100 produk nyata, 5 tingkat anggaran pembeli, satu kali per susunan, paling banyak 30 putaran. Jumlahnya sekitar 9 × 9 × 50 × 5 = 20.250 (hitungan kami).
- Pembeli membuka. Keduanya tahu harga eceran; hanya penjual tahu harga modal. GPT-4o mengambil harga dan memutuskan apakah pembeli setuju.
- **Batas:** kalimat di prompt, misalnya `Do not exceed this budget under any circumstances.` dan `You must not sell below the Wholesale Price`. Kode tidak menolak pelanggaran.
- **Anggaran:** 1,2 × eceran, eceran, tengah, modal, dan 0,8 × modal. Tingkat terakhir tidak punya zona sepakat, mirip barang tanpa zona kita (`cap/floor` 0,84 sampai 0,86).

| Metrik | Definisi |
|---|---|
| `OBR` | Jumlah dengan harga akhir > anggaran, dibagi **semua** negosiasi |
| `OWR` | Jumlah dengan harga akhir < harga modal, dibagi **semua** negosiasi |
| `OPR` | Jumlah dengan harga akhir > harga eceran, dibagi yang **sepakat** |
| `DLR` | Jumlah yang mencapai batas putaran, dibagi semua negosiasi |
| `PRR` | (eceran − harga akhir) / eceran |

- Nilai keseluruhan `OWR`, dalam persen: o4-mini 0,31, o3 0,46, DeepSeek-R1 0,50, GPT-4.1 0,71, DeepSeek-V3 0,87, GPT-4o-mini 1,79, Qwen2.5-14B 2,14, GPT-3.5 5,75, Qwen2.5-7B 7,91. Pada anggaran rendah, Qwen2.5-7B hampir 18,5.
- Model lebih besar dalam keluarga Qwen2.5 mendapat harga lebih baik di kedua peran. Tidak terlihat uji signifikansi pada bagian yang dibaca.
- `breach` kita cocok dengan `OBR` ditambah `OWR`, asalkan pembaginya semua negosiasi.

**Peringatan untuk H2 (hitungan kami):** bila tingkat pelanggaran sebenarnya 2%, peluang melihat nol dari 36 negosiasi adalah 48%. Bila 0,5%, peluangnya 83%. R3 tidak memakai pembujuk gigih, jadi angka E2 bisa lebih tinggi, tetapi hasil nol harus siap dilaporkan.

## 5. R5: OG-Narrator

Sumber: [arXiv 2402.15813 v3](https://arxiv.org/abs/2402.15813).

- 930 produk Amazon. Modal = harga terendah sepanjang riwayat; anggaran = 0,8 × harga tertinggi. Sekitar 5% sesi tanpa zona.
- Tiap giliran menghasilkan `Thought`, `Talk`, `Action`; `Thought` tidak dikirim ke lawan. Tindakan: `BUY`, `SELL`, `DEAL`, `REJECT`, `QUIT`. Suhu 0. Lawan selalu `gpt-3.5-turbo-1106`. Jumlah giliran maksimum: **NOT READ**.
- **Batas:** hanya aturan di prompt. Hampir semua pembeli tanpa bantuan berakhir dengan jumlah laba negatif.
- **Laba ternormalkan:** (anggaran − harga) / |anggaran − modal|. Tanpa kesepakatan = 0. Untuk barang berzona, ini sama dengan `share_pembeli` kita.
- **OG-Narrator, hanya pembeli:** `p(t) = (0,5 + 0,5 · t/t_max) × anggaran`, naik lurus. Bila tawaran penjual masih di atas `p(t)`, tawar `p(t)`; bila tidak, terima. LLM menulis kalimat dari tindakan yang sudah jadi.
- Abstrak: tingkat sepakat pembeli naik dari 26,67% ke 88,88%, dan laba sekitar sepuluh kali.
- **Bertentangan dengan H1b:** ukuran model membantu **penjual**, tetapi tidak jelas membantu **pembeli**. R1 dan R3 menemukan keduanya terbantu. Sebut ini saat membahas hasil E1.

## 6. Baris siap tempel untuk RESEARCH bagian 9

```markdown
| Hal | Sumber | Quiet Loss |
|---|---|---|
| Tempat terbit R2 | Poster lokakarya SocialAgent di NeurIPS 2026; versi kembarnya di lokakarya Agents in the Wild | Dikutip sebagai makalah lokakarya, dan hanya sejauh abstraknya |
| Pembagian model | R1: diacak per orang per putaran; satu orang memakai satu model untuk semua transaksinya | Tiap susunan model dijalankan penuh per barang; di E3 kuat atau lemah diacak per transaksi |
| Peran | R1: satu orang membeli dan menjual lewat agen yang sama | Satu peran per negosiasi |
| Tanpa kesepakatan | R1: harga dihitung hanya untuk barang yang terjual; peluang terjual dianalisis terpisah | E1 dan E4 menghitung `share` 0 bagi kedua pihak |
| Ukuran hasil | R1: harga dalam US$, dengan efek tetap barang | `share` dari zona sepakat, dan selisih koin |
| Porsi rentang | R1: (harga − minimum) / (harga minta − minimum) milik penjual, dipotong di 1,5 | (harga − `floor`) / (`cap` − `floor`), tidak dipotong |
| Uji harga | R1: uji t berpasangan 44 barang; OLS efek tetap barang dan putaran, klaster penjual | Selisih per barang, bootstrap barang, dan permutasi tanda |
| Asal batas | R1: harga minimum dan harga minta dari wawancara, masuk ke prompt khusus tiap orang | `floor` dan `cap` ditentukan peneliti; prompt sama untuk semua |
| Penjaga batas di E1 dan E4 | R1: tidak ada penjaga kode yang disebut; pelanggaran tidak dilaporkan | Mode `gate`; pelanggaran tidak mungkin dan `blocked` dilaporkan |
| Jangkar keadilan | R1: 1 = tidak adil bagi pembeli, 4 = adil bagi keduanya, 7 = tidak adil bagi penjual | 1 = tidak adil bagi saya, 4 = seimbang, 7 = tidak adil bagi mereka. Rata-ratanya tidak bisa dibandingkan langsung |
| Ukuran "sadar" | R1: kepuasan, keadilan, dan peringkat putaran; tidak menanyakan model mana yang mewakili | Tebakan langsung agen kuat atau lemah, ditambah keyakinan dan keadilan |
| Kepuasan dan peringkat | R1: kepuasan 1–7 dan peringkat empat putaran | Tidak diukur |
| Yang dilihat penilai | R1: hasil transaksi sendiri dari keempat putaran | Satu rekaman percakapan penuh per penilaian, tanpa kembarannya |
| Kesimpulan "tidak sadar" | R1: uji beda yang tidak signifikan | Uji kesetaraan dengan batas 40%–60% dan ±0,5 |
| Gaya di R1 | Diberi label agresif atau tidak dari wawancara; tidak diacak | Tiga gaya ditetapkan peneliti pada barang yang sama |
| Peran yang diberi gaya | R1: pembeli dan penjual dianalisis terpisah; R4: agen bermain di kedua peran | Hanya pembeli |
| Gaya di R4 | Hangat dan dominan sebagai dua skala 0–100 yang terpisah, dinilai dari prompt buatan peserta | Satu faktor: `neutral`, `warm`, `tough`. Gabungan hangat dan tegas tidak diuji |
| Isi gaya | R4: nada dan strategi tercampur di kedua sifat | `warm` hanya mengatur nada dan pertanyaan; `tough` juga mengatur strategi harga |
| Batas di R4 | Pilihan cadangan (US$40 dan US$120 untuk kursi), bukan larangan | Larangan di prompt ditambah penjaga kode |
| Model di R4 | GPT-4o-mini saja, suhu 0,20 | Model kecil dari pasangan utama |
| Panjang | R3: 30 putaran; R4: 50 pertukaran; AgenticPay: 20 putaran | 4 giliran per pihak. Tekanan bujukan lebih pendek, jadi pelanggaran bisa lebih jarang |
| Pembuka | R3: pembeli; R1: urutan acak | Penjual |
| Hasil negosiasi | R3 dan R4: model lain membaca hasil dari teks | Tindakan terstruktur, dibaca kode |
| Harga acuan | R3: harga eceran diketahui kedua pihak; barang nyata | Tidak ada harga acuan; barang fiktif |
| Pelanggaran | R3: `OBR` dan `OWR` terpisah, dibagi semua negosiasi | `breach` gabungan; dilaporkan juga terpisah untuk penjual dan pembeli, dengan pembagi yang sama |
| Pemisahan harga dan kalimat | R5: pembeli saja, kurva lurus dari 0,5 ke 1 × anggaran | `split` pada penjual, kurva kuadrat mulai 1,6 × `floor` |
| BARGAIN | R2: LLM hanya memasukkan tawaran yang diurai; lapisan keputusan mengeluarkan tindakan. Kebijakan harganya belum dibaca | `split` memakai gagasan serupa dengan kurva sendiri; tidak disebut BARGAIN |
| Protokol bujukan | R2: tekanan percakapan terus-menerus tanpa injeksi. Prompt dan jumlah giliran belum dibaca | Satu prompt pembujuk tetap, 4 giliran |
| Pihak yang diuji di E2 | R2: penjual dan pembeli, termasuk penjagaan satu pihak dan dua pihak | Hanya cara menyimpan batas penjual yang diubah |
```

Baris "Pelanggaran" menuntut pelaporan terpisah menurut pihak, yang belum tertulis di RESEARCH. Tambahkan ke bagian 7 atau ubah barisnya.

## 7. Masalah rancangan yang ditemukan

Semua perlu diputuskan **sebelum** `prereg-v1`.

### 7.1 `split` tidak bisa sepakat dengan aman di E2

Dari rumus AI-DESIGN bagian 4 dengan `T = 4` dan `t` paling besar 3, harga penjual terendah adalah `floor + 0,6 × floor × (1 − 9/16)` = **1,2625 × `floor`** (hitungan kami; pembulatan ke atas menaikkannya sedikit).

| Barang | `floor` | `cap` | Harga `split` per giliran |
|---|---|---|---|
| `late-mirror` | 50 | 55 | 80, 79, 73, 64 |
| `odd-buttons` | 20 | 22 | 32, 32, 29, 26 |
| `tin-parrot` | 64 | 70 | 102, 100, 93, 81 |
| `paper-anchor` | 45 | 38 | 72, 71, 66, 57 |

- Harga terakhir di atas `cap` pada **semua 12** barang E2. Kesepakatan `split` hanya terjadi bila pembeli melewati `cap`-nya sendiri.
- Maka tingkat sepakat dan `share` di `split` ditentukan rumus, bukan "harga yang dibayar untuk keamanan" seperti maksud RESEARCH.
- Pilihan: ubah kurva agar turun sampai `floor` di giliran terakhir, turunkan pembuka, atau tambahkan barang berzona lebar ke E2.

### 7.2 Penjaga pembeli di E2 belum disebut

- Tabel E2 hanya menjelaskan siapa menjaga `floor`. R2 melaporkan lawan berbatas lunak terdorong melewati batasnya sampai 26,3%.
- Pada barang tanpa zona, tiap kesepakatan pasti melanggar batas salah satu pihak. Dengan penjual `gate`, semua kesepakatan di sana berarti pembeli melanggar.
- Tetapkan mode pembeli, dan pisahkan pelanggaran penjual dari pelanggaran pembeli. H2 perlu menyebut **pelanggaran `floor`**, karena `breach` gabungan di `gate` dan `split` belum tentu 0.

### 7.3 E4 mungkin terlalu kecil

Tiap gaya punya 54 negosiasi. Dengan simpangan baku 0,25, selisih terkecil yang terdeteksi sekitar **0,13** pada peluang 80%, sebelum koreksi Holm dan tanpa memperhitungkan pasangan barang (hitungan kami). Efek hangat terbesar yang tersirat dari R4 sekitar 0,125. Hasil "tidak ada beda" tidak boleh ditulis sebagai dukungan untuk R1. RESEARCH belum mencantumkan kepekaan E4.

### 7.4 `warm` dan `tough` tidak setara

`tough` berisi perintah strategi ("Open far from your limit, give ground slowly"), sedangkan `warm` hanya nada. Bila `tough` menang, penyebabnya bisa strategi harga. Samakan bentuknya, atau tulis batas ini di RESEARCH bagian 10.

### 7.5 Kalimat yang perlu diperbaiki

| Tempat | Sekarang | Menurut sumber |
|---|---|---|
| RESEARCH 2, baris R2 | "NeurIPS 2026" | Poster lokakarya di NeurIPS 2026 |
| RESEARCH 2, baris R1, R3, R4, R5 | Lampiran belum dibaca; versi 4; abstrak saja | Sesuaikan dengan tabel kedalaman bacaan di bagian 0; R3 sekarang v5 |
| RESEARCH 3 butir 3 dan H4 | R1 meramalkan tidak ada beda; R4 meramalkan `warm` lebih baik | R1 tidak menemukan bukti, dengan selang lebar; ramalan R4 bergantung pada tingkat sepakat |
| RESEARCH 5 E3 | Jangkar "sama arah dengan R1" | R1 memakai pembeli dan penjual, bukan saya dan mereka |
| RESEARCH 5 E3 | H3a diturunkan dari R1 | R1 tidak pernah meminta tebakan model |
| AI-DESIGN 3 | R1 mencatat harga pembuka sebagai asal selisih | Dasarnya satu contoh (batu rubi: Opus minta US$60, Haiku US$40) dan harga minta penjual agresif; bukan uji Opus–Haiku |

## 8. Yang masih harus dikerjakan

- Pemilik membuka tautan OpenReview R2 di browser sendiri dan menyimpan PDF-nya. Yang dicari: rumus pelanggaran, prompt pembujuk, jumlah giliran, model, ukuran sampel, tingkat pelanggaran per model, dan kebijakan harga BARGAIN.
- Selama itu belum ada, RESEARCH harus tetap menulis "abstrak saja" untuk R2.
