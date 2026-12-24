# ART-DIRECTION: film kartun pendek dari pasar malam

Dokumen ini menang untuk rupa, gerak, dan suara.

## 1. Gagasan

Kartun pendek tahun 1930-an yang diputar dari pita usang: tokoh berlengan selang, garis tinta tebal, latar cat air pasar malam, dan layar yang membuka dari lingkaran hitam. Riang di permukaan, lalu jujur saat tirai dibuka.

**Tiga benda yang harus diingat orang:**
1. **Boneka tangan** yang sama meyakinkannya, siapa pun yang menggerakkan.
2. **Tali harga** dengan label yang bergeser di antara dua batas tertutup.
3. **Tirai bawah** yang terangkat dan memperlihatkan tangannya.

**Gaya zamannya, bukan karya tertentu.** Gaya "rubber hose" boleh dipakai siapa saja. Yang tidak boleh:
- Meniru tokoh, nama, logo, huruf judul, musik, atau adegan dari Cuphead, The Cuphead Show!, atau studio lain, dan memakai nama itu di situs.
- Tokoh berkepala cangkir, gelas, cerek, piala, atau dadu. Topi cangkir Bix diganti sepatu bot karena alasan ini.
- Lingkaran sepusat di belakang judul, yang langsung mengingatkan orang pada satu studio.
- Karikatur ras dari masa itu: wajah hitam atau cokelat tua dengan bibir pucat lebar, atau logat yang ditulis salah.

**Yang juga dihindari:** robot, otak bercahaya, gradasi ungu, neon, kartu kaca buram, emoji sebagai ikon, dan boneka yang meniru wayang atau budaya tertentu.

## 2. Warna

| Token | Hex | Guna |
|---|---|---|
| `--paint` | `#1C5052` | Latar halaman, cat hijau laut |
| `--wing` | `#10282C` | Sisi panggung yang gelap, kaki halaman |
| `--cel` | `#FBECCB` | Teks di atas gelap, permukaan kartu |
| `--ink` | `#1F1614` | Garis, teks di atas terang, kartu judul |
| `--card` | `#E2B765` | Karton: label harga, lipatan, papan |
| `--tomato` | `#E8623A` | Tombol utama dengan tepi `cel` |
| `--gain` | `#1F6B45` | Untung |
| `--loss` | `#A8231C` | Kerugian sunyi |

Kontras yang sudah dihitung:

| Pasangan | Rasio | Boleh untuk |
|---|---|---|
| `cel` di `paint` | 7,75 | Semua teks |
| `cel` di `wing` | 13,19 | Semua teks |
| `ink` di `cel` | 15,18 | Semua teks |
| `ink` di `card` | 9,46 | Semua teks |
| `ink` di `tomato` | 5,27 | Teks tombol |
| `gain` di `cel` | 5,53 | Semua teks |
| `loss` di `cel` | 6,15 | Semua teks |
| `tomato` di `wing` | 4,58 | Semua teks |
| `tomato` di `paint` | **2,69** | **Hiasan saja**, tidak untuk teks, ikon, atau batas tombol |

- Sapuan cat di latar halaman paling terang `#2F6561`, supaya `cel` tetap terbaca (5,69).
- Untung dan rugi selalu disertai tanda dan kata, tidak pernah warna saja.
- **Penjual dan pembeli tidak memakai warna untung atau rugi.** Penjual di kiri, pembeli di kanan, selalu.
- Hanya satu tema. Pasar ini selalu senja.

## 3. Huruf

| Peran | Huruf | Catatan |
|---|---|---|
| Nama situs dan judul | Corben Bold | Berdasarkan huruf Amerika 1930-an. Hanya 22 px ke atas, dengan bayangan keras |
| Teks | Atkinson Hyperlegible Next | 17 px dasar, tinggi baris 1,55 |
| Harga dan data | Martian Mono | Angka sejajar |

Ketiganya berlisensi OFL dan disimpan sendiri dalam WOFF2 dengan subset Latin.

**Kartu judul.** Tugas di The Blind Stall tampil seperti kartu di antara dua adegan film bisu: latar `ink`, teks `cel`, bingkai ganda, rata tengah. Kelasnya `.intertitle`. Kartu biasa (`.paper`) berlatar `cel` dengan satu garis tipis di dalam tepinya.

## 4. Panggung

```
 ╭──────────── ── awning ─────────────╮
 │   ○      ○      ○      ○      ○      │   lampu bohlam
 │                                      │
 │     (penjual)          (pembeli)     │   boneka setinggi 46% panggung
 │     “kalimat”          “kalimat”     │   balon kartun, satu per pihak
 │──────────────────────────────────────│   tepi panggung
 │  ▓▓▓▓──────────[ 61 ]──────────▓▓▓▓  │   tali harga, dua lipatan karton
 │  ░░░░░░░░ tirai bawah ░░░░░░░░░░░░░  │   tangan ada di balik sini
 ╰──────────────────────────────────────╯
```

- Rasio 16:10 di layar lebar dan 4:5 di ponsel. Di ponsel balon kalimat pindah ke bawah tali harga. Panggung selebar 520–719 px memakai 16:10 dengan balon di bawah tali harga. Panggung kecil di bawah 440 px memakai 5:4 dan coretan pena sebagai kalimat.
- Kalimat yang lebih lama selalu di atas yang lebih baru, siapa pun yang bicara terakhir.
- Latarnya pasar malam saat senja dalam sapuan cat tipis: tenda, kincir, bukit. **Tanpa garis tinta**, karena garis hanya milik yang bermain.
- Awning belang `tomato` dan krem, lampu bohlam dengan satu yang mati, dan tirai merah berumbai.
- Bekas pita film: butiran di seluruh panggung, sudut yang menggelap, dan goresan sesekali. Butiran bergerak hanya di panggung penuh, dan **tidak pernah di atas kalimat**.
- Satu komponen `Stage` dipakai di semua ruang. Jangan membuat versi kedua.
- Semua gambar SVG yang ditulis tangan di kode. Tidak ada gambar unduhan atau buatan model gambar.

### Tali harga

- Skalanya linier dan sama untuk kedua kembaran. Ujungnya diberi angka hanya setelah lipatan terbuka.
- Label harga berayun paling banyak 4° dan berhenti dalam 500 ms.
- Penawaran lama meninggalkan goresan spidol kecil, jadi jalannya negosiasi terbaca sekali lihat.
- Pada pembukaan, zona sepakat diarsir dan dibagi dua warna karton menurut `share`.

## 5. Boneka

- Enam boneka. Bentuk dasar: kepala besar, badan kain berbentuk lonceng, dua lengan selang tanpa siku, sarung tangan putih gemuk, satu ciri kuat. Garis `ink` 4 px dengan tebal tidak rata.
- Mata "pie-cut": lonjong putih, anak mata hitam dengan satu irisan hilang. Tamsin memejam senang, dan Bix punya satu mata kancing.
- **Bukan manusia nyata dan bukan suku tertentu.** Cirinya barang dari lapaknya: jam di topi (Oriel), sepatu bot temuan (Bix), pot tanaman (Tamsin), paruh dari kertas peta (Corvin), leher akordeon (Sorrel), kap lampu (Wick).
- **Semua boneka memakai sarung tangan putih yang sama.** Karena itu sarung tangan putih tidak pernah menjadi tanda model di balik tirai.
- Lima keadaan: `idle`, `talk`, `offer`, `think`, `walk`. Tiap keadaan punya posisi tangan sendiri dan lengannya melengkung mengikuti. Semua boneka memantul kecil mengikuti irama yang sama.
- Lengan memakai `d: path()` di CSS. Browser yang belum bisa langsung berganti pose, tanpa gerak antara.
- Boneka yang sama harus terlihat sama saat dimainkan agen kuat atau lemah. Ada uji potret yang membandingkan keduanya piksel demi piksel.

### Tangan

| Agen | Tangan |
|---|---|
| Model kuat | Sarung beledu ungu tua, manset kuningan, jari luwes |
| Model lemah | Sarung tangan rajut, satu jari terlalu besar |
| Kode | Capit kayu |
| AI pengunjung | Tangan bergaris tepi `cel` dengan nama akunnya di pergelangan |

Tangan rajut harus menggemaskan, bukan bodoh. Pesannya "lebih kecil", bukan "jelek".

## 6. Gerak

| Kejadian | Lama | Cara |
|---|---|---|
| Balon muncul | 160 ms | Skala dari 0,96 |
| Label bergeser | 350 ms | Melambat di akhir, lalu ayun |
| Cap kesepakatan | 220 ms | Sekali tekan |
| Tirai terbuka | 900 ms | Kain berlipat ke atas |
| Iris terbuka | 800 ms | Lingkaran di tengah hitam membuka sampai penuh, tidak pernah menyorot satu pihak dan tidak menahan apa pun |
| Iris menutup | 600 ms | Hanya di halaman depan, sebelum rekaman diulang |
| Koin jatuh | 60 ms per koin | Paling banyak 24 koin; sisanya sebagai angka |

`prefers-reduced-motion`: tirai langsung terbuka, label langsung pindah, koin langsung berupa angka, tanpa iris, butiran, goresan, dan pantulan.

## 7. The Lab

Koran dagang yang dibaca siang hari: latar `cel`, teks `ink`, garis tipis, dan karton sebagai penanda. Boneka hanya muncul di rekaman.

- Grafik utama: titik per barang dengan garis penghubung kembaran, dan selang kepercayaan sebagai batang tebal.
- Angka makalah tampil sebagai garis putus-putus berlabel, bukan warna saja.
- Tiap grafik punya tabel yang setara.
- Kuat dan lemah dibedakan bentuk: lingkaran penuh dan lingkaran kosong.

## 8. Suara

Dibuat dengan Web Audio, tanpa berkas. Mati sampai dinyalakan.

| Kejadian | Bunyi |
|---|---|
| Tawaran | Ketukan kayu, nadanya mengikuti posisi harga |
| Sepakat | Dua ketukan |
| Tirai | Gesekan kain pendek |
| Koin | Dentingan kecil, paling banyak 12 |
| Iris terbuka | Lagu pembuka ragtime ciptaan sendiri, sekitar 1,4 detik |

## 9. Tanda gagal

Perbaiki bila potret layar memperlihatkan salah satu ini:

- Kalimat menutupi boneka atau tali harga.
- Label harga keluar panggung di 390 px.
- Dua lipatan terlihat seperti tombol.
- Mata pertama kali jatuh ke lampu, bukan ke kalimat.
- The Reckoning terasa seperti tabel.
- Butiran atau goresan membuat kalimat lebih sulit dibaca.
- Orang mengira ini produk resmi Cuphead.
- Penampilan apa pun membocorkan agen kuat atau lemah sebelum waktunya.
