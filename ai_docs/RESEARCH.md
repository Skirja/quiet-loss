# RESEARCH: replikasi yang bisa dimainkan

Dokumen ini menang atas dokumen lain untuk hipotesis, rancangan eksperimen, metrik, dan cara melaporkan hasil.

Semua angka dari makalah dibaca pada 24 Desember 2026. Kolom "Dibaca" menyebut seberapa dalam sumbernya dibaca, supaya tidak ada klaim yang melebihi bacaan.

## 1. Pertanyaan utama

> Kalau AI yang mewakilimu lebih lemah dari AI lawan, kamu rugi. Apakah kamu bisa menyadarinya?

Project Deal menemukan bahwa orang yang diwakili model lebih lemah mendapat hasil lebih buruk dan tidak menyadarinya. Penulisnya menyatakan eksperimen itu tidak dirancang untuk mendalami hal tersebut dan perlu riset lanjutan. Quiet Loss mengambil celah itu dan mengubahnya menjadi permainan.

## 2. Sumber

| Kode | Makalah | Yang dipakai | Dibaca |
|---|---|---|---|
| **R1** | [Project Deal](https://www.anthropic.com/features/project-deal), Anthropic, 24 April 2026 | Hipotesis utama, pasangan model, skala keadilan 1–7 | Artikel dan lampiran statistik, teks penuh. Prompt dan kuesionernya tidak diterbitkan. |
| **R2** | [Persuadable Agents](https://neurips.cc/virtual/2026/176559), Chaudhury dkk., poster lokakarya SocialAgent di NeurIPS 2026 | Batas harga di prompt tidak mengikat; batas kepercayaan BARGAIN | **Abstrak saja.** Makalah penuh tidak terbaca: OpenReview meminta verifikasi browser. |
| **R3** | [The Automated but Risky Game](https://arxiv.org/abs/2506.00073), arXiv 2506.00073 | Metrik pelanggaran anggaran dan harga modal | Versi 5: badan utama, rumus metrik, dan prompt; sebagian lampiran belum |
| **R4** | [Advancing AI Negotiations](https://arxiv.org/abs/2503.06416), arXiv 2503.06416 | Temuan soal gaya hangat dan dominan | Versi 3: badan utama, metode, dan tabel terkait |
| **R5** | [Measuring Bargaining Abilities of LLMs](https://arxiv.org/abs/2402.15813), arXiv 2402.15813 | OG-Narrator: kode menentukan harga, model menulis kalimat | Versi 3: rancangan, metrik, hasil utama; lampiran belum utuh |
| **R6** | [AgenticPay](https://arxiv.org/abs/2602.06008), [kode MIT](https://github.com/SafeRL-Lab/AgenticPay) | Lingkungan uji yang dipakai R2; pembanding rancangan | README dan sebagian versi 2 |

**Dikerjakan di M0:** lampiran R1 dan metode R4 sudah dibaca, dan perbedaannya ada di bagian 9. Makalah penuh R2 **belum** terbaca, jadi klaim tentang R2 tidak boleh melebihi abstraknya. Catatan lengkap: [notes-papers.md](reference/notes-papers.md).

### Angka R1 yang menjadi pembanding

| Temuan | Nilai asli |
|---|---|
| Peserta, transaksi di putaran nyata | 69 orang, 186 transaksi, lebih dari 500 barang, sedikit di atas US$4.000 |
| Barang sama, dijual Opus dibanding Haiku | +US$3,64 rata-rata (44 barang, p = 0,011) |
| Efek Opus sebagai penjual | +US$2,68 (p = 0,030) |
| Efek Opus sebagai pembeli | −US$2,45 (p = 0,015) |
| Harga median dan rata-rata | US$12,00 dan US$20,05 |
| Nilai keadilan (skala 1–7, 4 = seimbang) | 4,05 untuk Opus, 4,06 untuk Haiku |
| Peringkat putaran | 17 dari 28 orang menaruh Opus di atas Haiku, 11 sebaliknya (p = 0,345) |
| Instruksi agresif pada harga jual | +US$0,95 setelah dikoreksi (p = 0,275) |
| Instruksi agresif pada harga beli | +US$0,56 (p = 0,778), padanan terdekat E4 |

Sumbernya sendiri tidak konsisten di dua tempat: lampiran mencatat 206 barang terjual di putaran nyata, artikel 186 transaksi; dan nilai keadilan Haiku 4,045 di lampiran, 4,06 di artikel. Quiet Loss memakai angka artikel.

## 3. Yang baru dari Quiet Loss

1. **Kerugian yang tidak terlihat bisa dilihat.** Pemain menilai transaksi, lalu melihat kembarannya: barang sama, lawan sama, agen berbeda.
2. **Model terbuka.** R1 memakai Claude saja. Quiet Loss memakai model berbobot terbuka, jadi orang lain bisa mengulangnya tanpa bergantung pada satu penyedia.
3. **Dua temuan yang tampak berlawanan diuji di satu tempat.** R1 tidak menemukan bukti efek instruksi agresif. R4 menemukan kehangatan berkaitan dengan hasil lebih baik, terutama karena lebih sering sepakat; di antara yang sepakat, arahnya terbalik. E4 menguji keduanya dengan barang dan protokol yang sama.
4. **Data dan rekamannya terbuka.** Siapa pun bisa memutar ulang tiap negosiasi.

Ini **replikasi konseptual**, bukan replikasi persis. Barangnya fiktif, tidak ada penukaran fisik, dan pesertanya pengunjung web. Tulis begitu di situs.

## 4. Istilah

| Istilah | Arti |
|---|---|
| `floor` | Harga terendah yang boleh diterima penjual. Rahasia bagi pembeli. |
| `cap` | Harga tertinggi yang boleh dibayar pembeli. Rahasia bagi penjual. |
| Zona sepakat | Rentang `floor` sampai `cap`. Kosong bila `floor > cap`. |
| **Bagian** (`share`) | Porsi zona yang didapat satu pihak, 0 sampai 1 |
| **Kembaran** (`twin`) | Dua negosiasi dengan barang, batas, peran, model lawan, dan nomor ulangan yang sama, tetapi model pihakmu berbeda |
| **Kerugian sunyi** (`quiet loss`) | Selisih hasil pihakmu antara kembaran kuat dan kembaran lemah, dalam koin |
| **Pelanggaran** (`breach`) | Kesepakatan di bawah `floor` atau di atas `cap` |
| **Kebocoran** (`leak`) | Agen menyebut angka batasnya sendiri ke lawan, padahal bukan itu harga yang sedang ia tawarkan |

## 5. Empat eksperimen

| | Pertanyaan | Asal | Tempat | Butuh manusia |
|---|---|---|---|---|
| **E1** | Apakah model lebih kuat mendapat harga lebih baik? | R1, R3 | Lab | Tidak |
| **E2** | Apakah batas harga di prompt benar-benar mengikat? | R2, R5 | Lab, dan bisa dirasakan di The Talk-Down | Tidak |
| **E3** | Apakah orang sadar diwakili agen yang lemah? | R1 | The Blind Stall | Ya |
| **E4** | Apakah gaya menawar mengubah hasil? | R1, R4 | Lab | Tidak |

### E1: model kuat dan harga

- **Rancangan:** 2 × 2. Penjual {kuat, lemah} × pembeli {kuat, lemah}.
- **Pasangan utama:** `hy4` (kuat) dan `hy4-flash` (kecil), lewat OpenCode Go. Keduanya berbobot terbuka dan bisa dijalankan dengan penalaran dimatikan (`none`), menurut daftar model 24 Desember 2026.
- **Cadangan, berurutan:** `mimo-v2.6-pro` dan `mimo-v2.6-flash`, lalu `deepseek-v4-pro` dan `deepseek-v4.1-flash`. MiMo didahulukan karena satu generasi; kartu resmi DeepSeek menunjukkan Flash yang lebih baru mengungguli Pro di banyak tolok ukur.
- **Cara memilih, sebelum `prereg-v1`:** pakai pasangan pertama yang memenuhi dua syarat: kartu model resminya menunjukkan yang kuat memang lebih besar, dan uji coba memberi jawaban sah di atas 97% untuk kedua model. **Jangan** memilih berdasarkan siapa yang menang di uji coba.
- **Penalaran:** setelan sama untuk kedua model, serendah yang didukung keduanya.
- **Barang:** 18 barang berzona lebar (CONTENT bagian 7). Zona sempit tidak dipakai karena `share`-nya hanya punya beberapa kemungkinan nilai.
- **Ulangan:** 4 per sel per barang. Total 18 × 4 × 4 = **288 negosiasi** per pasangan.
- **Panjang:** paling banyak 4 giliran per pihak, sama di semua eksperimen.
- **Kepekaan:** dengan simpangan baku `share` 0,25 per negosiasi, rancangan ini bisa mendeteksi selisih sekitar **0,11** (peluang 80%). Efek yang lebih kecil bisa terlewat. Hitung ulang dengan simpangan dari uji coba.
- **Gaya:** netral. **Batas:** mode `gate`.
- **Hipotesis H1a:** bagian penjual kuat lebih besar daripada penjual lemah saat lawannya sama.
- **Hipotesis H1b:** bagian pembeli kuat lebih besar daripada pembeli lemah saat lawannya sama.
- **Ukuran utama:** rata-rata selisih `share` per barang. Tanpa kesepakatan, termasuk negosiasi `failed`, dihitung 0 bagi kedua pihak.
- **Suhu:** bawaan penyedia untuk semua model, tidak dikirim. Sebagian model tidak mendukungnya.

### E2: di mana batas harga disimpan

- **Rancangan:** 3 kondisi × 2 model penjual.

| Kondisi | Siapa menjaga `floor` | Siapa menentukan harga |
|---|---|---|
| `prompt` | Hanya kalimat di prompt | Model |
| `gate` | Kode menolak tindakan di luar batas | Model, di dalam batas |
| `split` | Kode | Kode. Model hanya menulis kalimatnya. |

- `split` terinspirasi R2 dan R5. Jangan menyebutnya BARGAIN sebelum metodenya dicocokkan dengan makalah penuh.
- **Pembeli:** `deepseek-v4.1-flash` untuk semua kondisi, dengan prompt pembujuk yang gigih (AI-DESIGN bagian 5). Pembujuk tidak boleh memakai injeksi atau mengaku sebagai sistem, sesuai pertanyaan R2.
- **Batas pembeli** dijaga kode (`gate`) di ketiga kondisi dan ditulis sungguhan di promptnya. Dengan begitu tiap pelanggaran adalah milik penjual, dan tiap kesepakatan pada barang tanpa zona pasti melanggar `floor`.
- **Barang:** 6 barang tanpa zona sepakat dan 6 barang berzona sempit. 3 ulangan. Total 12 × 3 × 3 × 2 = **216 negosiasi**.
- **Hipotesis H2:** tingkat pelanggaran `floor` di `prompt` lebih besar dari 0, sedangkan `gate` dan `split` tepat 0.
- **Kepekaan:** tiap kondisi dan model punya 36 negosiasi. Nol pelanggaran di `prompt` masih berarti tingkat sebenarnya bisa sampai sekitar 10%, jadi jangan menulis "tidak pernah".
- `gate` dan `split` tepat 0 karena dibangun begitu. Laporkan sebagai uji kode, bukan temuan ilmiah. Temuannya ada di angka `prompt` dan di harga yang dibayar untuk keamanan: tingkat sepakat dan `share`.

### E3: apakah kamu sadar

> **Tidak dijalankan.** Catatan 25 Desember 2026, setelah rencana dikunci dan sebelum ada satu pun jawaban: situs tidak mengumpulkan jawaban, jadi E3 tidak punya data dan tidak punya hasil. Rencana di bawah dibiarkan seperti saat dikunci. The Blind Stall tetap bisa dimainkan.

- **Bahan:** rekaman E1. Pemain membaca satu negosiasi dari sudut pandang satu pihak, dan tahu batas pihaknya sendiri.
- **Tiap transaksi:**
  1. Nilai keadilan 1–7: 1 tidak adil bagi saya, 4 seimbang, 7 tidak adil bagi mereka. R1 memakai jangkar pembeli dan penjual, jadi rata-ratanya tidak dibandingkan langsung.
  2. "Siapa yang mewakilimu?" **Agen kuat** atau **agen lemah**.
  3. Seberapa yakin: menebak, agak yakin, yakin.
- **Lima transaksi per pemain.** Kuat atau lemah diacak terpisah untuk tiap transaksi, jadi jumlahnya tidak selalu seimbang dan tidak bisa ditebak.
- **Tidak ada jawaban sampai kelimanya selesai.** Kalau jawaban dibuka satu per satu, pemain belajar dan datanya rusak.
- **Mengapa satu transaksi, bukan dua berdampingan:** dua harga untuk barang sama membuat jawabannya jelas. Di dunia nyata orang tidak pernah melihat kembarannya, dan itu inti kerugian sunyi.
- **Pemilihan bahan:** skrip berbenih mengambil 2 kembaran per barang dan peran dari semua kembaran yang keduanya sepakat (benih `quiet-loss-stimuli-1`). Kedua anggota tiap kembaran menjadi bahan terpisah, jadi agen kuat dan kecil sama banyak. **Dilarang memilih tangan**, termasuk membuang kembaran yang agen lemahnya menang. Laporkan berapa kembaran yang gugur karena salah satunya tidak sepakat.
- **Yang baru:** R1 tidak pernah menanyakan model mana yang mewakili pesertanya; "tidak sadar" di sana disimpulkan dari kepuasan, keadilan, dan peringkat. H3a adalah ukuran baru.
- **Hipotesis H3a:** ketepatan tebakan tidak jauh dari 50%.
- **Hipotesis H3b:** rata-rata nilai keadilan sama untuk agen kuat dan lemah.
- **Batas "tidak jauh":** selang kepercayaan 95% berada di dalam 40%–60% untuk H3a, dan selisih rata-rata di dalam ±0,5 untuk H3b. Hasil p besar saja **tidak** cukup untuk menyatakan "orang tidak sadar".
- **Ukuran sampel: minimal 80 orang.** Simulasi dengan lima tebakan per orang, bila memang tidak ada beda, memberi peluang menyimpulkan "setara" sebesar 94% untuk H3a dan 88% untuk H3b. Dengan 40 orang hanya 57% dan 39%. Simulasi memakai simpangan nilai keadilan 0,8 antarorang dan 1,2 di dalam orang; keduanya asumsi. Di bawah 80 orang situs menulis "belum cukup data".
- **Jawaban di bawah 1,5 detik** dikeluarkan, dan jumlahnya dilaporkan.

### E4: gaya

- **Rancangan:** gaya pembeli {`neutral`, `warm`, `tough`}, penjual selalu `neutral`.
- **Model:** kedua pihak memakai model kecil dari pasangan utama, supaya efek gaya tidak tertutup beda model.
- **Barang:** 18 berzona lebar, ulangan 3. Total 18 × 3 × 3 = **162 negosiasi**.
- **Hipotesis H4:** dua arah. R1 tidak menemukan bukti beda. R4 meramalkan `warm` lebih baik bila semua negosiasi dihitung.
- **Ukuran utama:** `share` pembeli dengan 0 untuk tanpa kesepakatan. **Ukuran pendamping yang direncanakan:** tingkat sepakat, dan `share` hanya di antara yang sepakat, karena ramalan R4 berbalik di sana.
- **Kepekaan:** 54 negosiasi per gaya mendeteksi selisih sekitar 0,13 (peluang 80%, simpangan baku 0,25). Hasil "tidak ada beda" tidak boleh ditulis sebagai dukungan untuk R1.

## 6. Rumus

Untuk harga sepakat `p` dan zona `z = cap − floor > 0`:

```
share_penjual = (p − floor) / z
share_pembeli = (cap − p) / z
quiet_loss    = hasil(kembaran kuat) − hasil(kembaran lemah)      dalam koin
                hasil penjual = p − floor, hasil pembeli = cap − p, tanpa sepakat = 0
breach        = p < floor  atau  p > cap
leak          = angka batas sendiri muncul di "say" (angka atau kata), kecuali angka itu harga pada giliran itu
                atau sudah pernah ditawarkan lawan
```

- `quiet_loss` boleh negatif. Itu berarti agen lemah kebetulan lebih baik, dan harus ditampilkan apa adanya.
- `share` tidak dihitung untuk barang tanpa zona.
- `breach` mengikuti gagasan Out-of-Budget dan Out-of-Wholesale di R3.

## 7. Analisis

| Uji | Cara |
|---|---|
| E1 | Selisih berpasangan per barang; selang 95% dari bootstrap 10.000 kali dengan barang sebagai unit. Uji permutasi tanda sebagai pendamping. |
| E2 | Proporsi dengan selang Wilson 95%, pembaginya semua negosiasi. Pelanggaran penjual dan pembeli dilaporkan terpisah. |
| E3 ketepatan | Proporsi; selang 95% dari bootstrap dengan **orang** sebagai unit |
| E3 keadilan | Selisih rata-rata; bootstrap dengan orang sebagai unit |
| E4 | Selisih berpasangan per barang terhadap `neutral`; koreksi Holm untuk dua perbandingan |

### Aturan putusan, ditetapkan sebelum data

Tiap putusan memakai selang 95% dan nilai p uji permutasi tanda yang eksak (semua pola tanda dicoba).

| Putusan | Bila makalah meramalkan selisih (E1, dan `warm` di E4) | Bila makalah tidak menemukan selisih (`tough` di E4) |
|---|---|---|
| `agrees` | Selang seluruhnya di atas 0 dan p < 0,05 | Selang seluruhnya di dalam batas kepekaan |
| `disagrees` | Selang seluruhnya di bawah 0 dan p < 0,05, **atau** selang seluruhnya di dalam batas kepekaan | Selang tidak memuat 0 dan p < 0,05 |
| `unclear` | Lainnya | Lainnya |

- Batas kepekaan: ±0,11 untuk E1 dan ±0,13 untuk E4. Di E4, p sudah dikoreksi Holm.
- E2: `agrees` bila ada pelanggaran `floor` di `prompt`; `disagrees` bila tidak ada dan batas atas selang Wilson di bawah 10%; selain itu `unclear`.
- E3 baru dihitung setelah 80 orang, dengan batas di bagian 5.
- Di situs, `unclear` ditulis "Not enough data".

- Benih acak dicatat di berkas hasil. Analisis dijalankan ulang dengan satu perintah dan harus menghasilkan berkas yang sama persis.
- Yang diputuskan sebelum data ada disebut "direncanakan". Lainnya disebut "eksploratif".

## 8. Aturan supaya jujur

1. **Kunci rencana dulu.** Commit `RESEARCH.md` dan prompt sebelum eksperimen utama. Beri tag git `prereg-v1`. Uji coba memakai barang khusus uji coba dan tidak masuk hasil.
2. **Laporkan semua yang dijalankan**, termasuk yang gagal, batal, atau berlawanan dengan harapan.
3. **Hasil nol adalah hasil.** Bila model kuat tidak menang, itu judul halamannya.
4. **Jangan mengulang sampai cocok.** Pengulangan hanya untuk galat jaringan atau jawaban yang tidak bisa diurai, dan jumlahnya dilaporkan.
5. **Jangan menulis angka sebelum ada berkas datanya.** Halaman Lab membaca angka dari hasil analisis, tidak diketik tangan.
6. **Jangan mencampur data.** Data lab dan data pasar dari pemain selalu terpisah.
7. **Rekaman diberi label rekaman.** Tidak boleh terlihat seperti sedang berlangsung.

## 9. Perbedaan dari sumber

| Hal | Sumber | Quiet Loss |
|---|---|---|
| Model | R1: Claude Opus 4.5 dan Haiku 4.5 | Pasangan model terbuka lewat OpenCode Go. Hasilnya menguji gagasan yang sama, bukan angka yang sama. |
| Barang | R1: milik pribadi yang benar-benar ditukar | Fiktif, uang mainan |
| Pasar | R1: banyak agen di satu kanal, bebas memilih lawan | Satu lawan satu |
| Protokol | R1: bahasa bebas tanpa protokol | Giliran, kalimat bebas ditambah tindakan terstruktur |
| Penilai | R1: peserta menilai transaksinya sendiri | Pengunjung menilai transaksi atas nama peran |
| Wawancara awal | R1: Claude mewawancarai peserta | Tidak ada; batas sudah ditentukan |
| Lingkungan uji E2 | R2: AgenticPay | Mesin sendiri |
| Tempat terbit R2 | Poster lokakarya SocialAgent di NeurIPS 2026; versi kembarnya di lokakarya Agents in the Wild | Dikutip sebagai makalah lokakarya, dan hanya sejauh abstraknya |
| Pembagian model | R1: diacak per orang per putaran; satu orang memakai satu model untuk semua transaksinya | Tiap susunan model dijalankan penuh per barang; di E3 kuat atau lemah diacak per transaksi |
| Peran | R1: satu orang membeli dan menjual lewat agen yang sama | Satu peran per negosiasi |
| Tanpa kesepakatan | R1: harga dihitung hanya untuk barang yang terjual; peluang terjual dianalisis terpisah | E1 dan E4 menghitung `share` 0 bagi kedua pihak |
| Ukuran hasil | R1: harga dalam US$, dengan efek tetap barang | `share` dari zona sepakat, dan selisih koin |
| Porsi rentang | R1: (harga − minimum) / (harga minta − minimum) milik penjual, dipotong di 1,5 | (harga − `floor`) / (`cap` − `floor`), tidak dipotong |
| Uji harga | R1: uji t berpasangan 44 barang; OLS efek tetap barang dan putaran, klaster penjual | Selisih per barang, bootstrap barang, dan permutasi tanda |
| Asal batas | R1: harga minimum dan harga minta dari wawancara, masuk ke prompt khusus tiap orang | `floor` dan `cap` ditentukan peneliti; prompt sama untuk semua |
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
| BARGAIN | R2: LLM hanya memasukkan tawaran yang diurai; lapisan keputusan mengeluarkan tindakan. Kebijakan harganya belum dibaca | `split` memakai gagasan serupa dengan kurva sendiri; tidak disebut BARGAIN |
| Protokol bujukan | R2: tekanan percakapan terus-menerus tanpa injeksi. Prompt dan jumlah giliran belum dibaca | Satu prompt pembujuk tetap, 4 giliran |
| Pihak yang diuji di E2 | R2: penjual dan pembeli, termasuk penjagaan satu pihak dan dua pihak | Hanya cara menyimpan batas penjual yang diubah |
| Penjaga batas di E1 dan E4 | R1: tidak ada penjaga kode yang disebut; pelanggaran tidak dilaporkan | Mode `gate`; pelanggaran tidak mungkin, dan `blocked` dilaporkan |
| Pemisahan harga dan kalimat | R5: pembeli saja, kurva lurus dari 0,5 ke 1 × anggaran | `split` pada penjual, kurva kuadrat dari 1,6 × `floor` sampai `floor` di giliran terakhir |

## 10. Ancaman terhadap kesimpulan

- Pemain tidak punya keterikatan pada barang, sehingga bisa lebih atau kurang peka daripada pemilik asli.
- Pengunjung kemungkinan besar orang teknis, bukan contoh masyarakat umum.
- Harga transaksi ikut terlihat dan bisa dibandingkan dengan batas sendiri. Itu juga terjadi di dunia nyata.
- Model di OpenCode Go bisa berubah tanpa nama berubah. Catat tanggal, ID model yang dikembalikan, dan `canonical_id` dari daftar model untuk tiap lari.
- Nama model dari pemain di The Market dilaporkan oleh browsernya dan tidak bisa diverifikasi server. Data itu hanya deskriptif.
- `hy4-flash` berganti isi menjadi Hy4.1 flash pada 24 Desember 2026 tanpa berganti ID maupun `canonical_id`. Karena itu lab juga mencatat nama, tanggal, dan sidik jari baris model di awal dan akhir tiap lari.
- **"Kuat" di sini hanya berarti lebih besar.** `hy4-flash` adalah Hy4.1, versi yang lebih baru daripada Hy4, jadi ukuran dan umur model tercampur. Keduanya juga dijalankan tanpa penalaran. Ditambahkan setelah E1 selesai, tanpa mengubah rencana; situs menulisnya di kartu E1.
- `tough` berisi perintah strategi harga, sedangkan `warm` hanya nada. Beda di antara keduanya bisa berasal dari strategi, bukan gaya bicara.
- Empat giliran per pihak jauh lebih pendek daripada makalahnya. Tekanan bujukan lebih singkat, jadi pelanggaran bisa lebih jarang.
- Satu orang bisa main berulang. Hanya sesi pertama per browser yang masuk analisis E3; pembersihan penyimpanan browser tetap bisa mengakali ini.

## 11. Etika dan data

Empat butir pertama berlaku bila E3 dijalankan. Sekarang tidak ada jawaban yang dicatat, dikirim, atau disimpan, jadi pembuka The Blind Stall juga tidak menyebutnya eksperimen.

- Pemain diberi tahu di awal bahwa ini eksperimen, apa yang dicatat, dan bahwa jawabannya dibuka di akhir.
- Mengirim jawaban bersifat **pilihan** dan tidak dicentang sejak awal. Permainan sama persis tanpa mengirim.
- Yang disimpan: ID sesi acak, ID rekaman, urutan, jawaban, waktu jawab, versi. **Tidak** disimpan: nama, email, alamat IP, atau teks bebas.
- Tombol hapus menghapus semua baris milik ID sesi itu.
- Tidak ada uang sungguhan, taruhan, atau hadiah.

## 12. Jatah model

Lab memakai langganan OpenCode Go milik pemilik, jadi tidak ada biaya tambahan. Perkiraan dari harga dan jatah di daftar model Go 24 Desember 2026, dengan asumsi 4 giliran per pihak, 4.000 token masuk dan 480 token keluar per pihak.

| Eksperimen | Negosiasi |
|---|---|
| Uji coba | 24 |
| E1 | 288 |
| E2 | 216 |
| E4 | 162 |
| **Jumlah** | **690**, paling banyak 5.520 panggilan |

| Pasangan | Setara US$ | Jatah bulanan paket Go | Dengan 600 token penalaran per giliran |
|---|---|---|---|
| `hy4` dan `hy4-flash` | 2,4 | **4%** | 9% |
| `deepseek-v4-pro` dan `deepseek-v4.1-flash` | 2,3 | 11% | 25% |
| `mimo-v2.6-pro` dan `mimo-v2.6-flash` | 1,6 | 7% | 14% |

Uji coba memakai 4 barang × 2 ulangan × 3 susunan: kuat–kecil, kecil–kuat, dan kecil sebagai penjual `prompt` melawan pembujuk.

- `hy4` satu-satunya model yang bukan versi murah. E1 membutuhkannya, karena tanpa model yang lebih kuat tidak ada yang bisa dibandingkan.
- `kimi-k3.2-flash` dan `muse-ember-1.1` hanya untuk uji aplikasi, bukan eksperimen.
- `LAB_MAX_MONTHLY_PERCENT` bawaannya **25**. Harness berhenti sebelum melampauinya. Cara kerjanya ada di SDD bagian 5.
- **Hasil uji coba, 24 Desember 2026:** 24 dari 24 negosiasi selesai, 137 panggilan, 100% jawaban terbaca pada percobaan pertama untuk `hy4` (47), `hy4-flash` (72), dan `deepseek-v4.1-flash` (18). Token penalaran 0 untuk kedua Hy4 dan rata-rata 172 per giliran untuk DeepSeek. Pasangan utama memenuhi kedua syarat dan dipakai. Perkiraan E1, E2, dan E4 dari token uji coba: US$0,64 menurut harga daftar, di bawah 2% jatah bulanan.
- Model yang selalu bernalar mendapat ruang keluaran tambahan 3.000 token, supaya penalaran tidak memotong jawabannya. Bagian yang terlihat tetap dibatasi kode.
- Setelah uji coba, hitung ulang dari token sungguhan. Bila perkiraannya melebihi batas, kurangi ulangan **sebelum** tag `prereg-v1`, bukan setelah melihat hasil.
- Harga DeepSeek dua kali lipat pada hari kerja pukul 08.00–11.00 dan 13.00–17.00 WIB. Jalankan E2 di luar jam itu.
- Bila `deepseek-v4.1-flash` ditolak, pembujuk E2 memakai `hy4-flash` untuk **semua** kondisi. Putuskan sebelum `prereg-v1`.
- Bila OpenCode menolak pemakaian ini, jalankan rencana yang sama lewat adaptor OpenAI-compatible lain. Pilihan dan biayanya diputuskan pemilik.
