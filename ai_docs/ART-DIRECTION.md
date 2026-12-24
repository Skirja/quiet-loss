# ART-DIRECTION: panggung di bawah terpal biru

Dokumen ini menang untuk rupa, gerak, dan suara.

## 1. Gagasan

Lapak boneka di pasar malam. Terpal biru sebagai langit, lampu bohlam, papan harga karton bertulis spidol. Hangat dan sedikit usang, lalu dingin dan jujur saat tirai dibuka.

**Tiga benda yang harus diingat orang:**
1. **Boneka tangan** yang sama meyakinkannya, siapa pun yang menggerakkan.
2. **Tali harga** dengan label yang bergeser di antara dua batas tertutup.
3. **Tirai bawah** yang terangkat dan memperlihatkan tangannya.

**Yang dihindari:** robot, otak bercahaya, gradasi ungu, latar gelap dengan neon, kartu kaca buram, emoji sebagai ikon, dan boneka yang meniru wayang atau budaya tertentu.

## 2. Warna

| Token | Hex | Guna |
|---|---|---|
| `--tarp` | `#1B4F9C` | Latar utama |
| `--deep` | `#0E2A5C` | Dalam panggung, kaki halaman |
| `--bulb` | `#FFF4CF` | Teks di atas biru, permukaan lembar |
| `--ink` | `#101A33` | Teks di atas terang |
| `--card` | `#D9B27C` | Karton: label harga, lipatan, papan |
| `--orange` | `#F2701D` | Tombol utama dengan tepi `bulb` 2 px, garis terpal |
| `--gain` | `#1F6B45` | Untung |
| `--loss` | `#B3261E` | Kerugian sunyi |

Kontras yang sudah dihitung:

| Pasangan | Rasio | Boleh untuk |
|---|---|---|
| `bulb` di `tarp` | 7,22 | Semua teks |
| `bulb` di `deep` | 12,69 | Semua teks |
| `ink` di `bulb` | 15,68 | Semua teks |
| `ink` di `card` | 8,71 | Semua teks |
| `ink` di `orange` | 5,84 | Teks tombol |
| `gain` di `bulb` | 5,88 | Semua teks |
| `loss` di `bulb` | 5,94 | Semua teks |
| `orange` di `deep` | 4,73 | Semua teks |
| `orange` di `tarp` | **2,69** | **Hiasan saja**, tidak untuk teks, ikon, atau batas tombol |

- Untung dan rugi selalu disertai tanda dan kata, tidak pernah warna saja.
- **Penjual dan pembeli tidak memakai warna untung atau rugi.** Penjual di kiri, pembeli di kanan, selalu.
- Hanya satu tema. Pasar ini selalu malam.

## 3. Huruf

| Peran | Huruf | Catatan |
|---|---|---|
| Papan nama dan judul | Bagel Fat One | Hanya 28 px ke atas |
| Teks | Atkinson Hyperlegible Next | 17 px dasar, tinggi baris 1,55 |
| Harga dan data | Martian Mono | Angka sejajar |

Simpan sendiri dalam WOFF2 dengan subset Latin. Periksa lisensinya di M0. Bila salah satu tidak bisa dipakai, ganti dengan huruf berlisensi OFL yang setara dan catat.

## 4. Panggung

```
 ╭──────────── garis terpal ────────────╮
 │   ○      ○      ○      ○      ○      │   lampu bohlam
 │                                      │
 │     (penjual)          (pembeli)     │   boneka setinggi 46% panggung
 │     “kalimat”          “kalimat”     │   balon kertas, satu per pihak
 │──────────────────────────────────────│   tepi panggung
 │  ▓▓▓▓──────────[ 61 ]──────────▓▓▓▓  │   tali harga, dua lipatan karton
 │  ░░░░░░░░ tirai bawah ░░░░░░░░░░░░░  │   tangan ada di balik sini
 ╰──────────────────────────────────────╯
```

- Rasio 16:10 di layar lebar dan 4:5 di ponsel. Di ponsel balon kalimat pindah ke bawah tali harga. Panggung selebar 520–719 px memakai 16:10 dengan balon di bawah tali harga. Panggung kecil di bawah 440 px memakai 5:4 dan coretan pena sebagai kalimat.
- Kalimat yang lebih lama selalu di atas yang lebih baru, siapa pun yang bicara terakhir.
- Satu komponen `Stage` dipakai di semua ruang. Jangan membuat versi kedua.
- Semua gambar SVG yang ditulis tangan di kode. Tidak ada gambar unduhan atau buatan model gambar.

### Tali harga

- Skalanya linier dan sama untuk kedua kembaran. Ujungnya diberi angka hanya setelah lipatan terbuka.
- Label harga berayun paling banyak 4° dan berhenti dalam 500 ms.
- Penawaran lama meninggalkan goresan spidol kecil, jadi jalannya negosiasi terbaca sekali lihat.
- Pada pembukaan, zona sepakat diarsir dan dibagi dua warna karton menurut `share`.

## 5. Boneka

- Enam boneka. Bentuk dasar: kepala, badan kain, dua lengan, satu ciri kuat. Garis `ink` 3 px dengan tebal sedikit tidak rata.
- **Bukan manusia nyata dan bukan suku tertentu.** Pakai kain berwarna: hijau lumut, bata, abu, kuning tua, nila, dan putih gading.
- Empat keadaan: `idle`, `talk`, `offer`, `walk`. Gerak memakai transform saja.
- Boneka yang sama harus terlihat sama saat dimainkan agen kuat atau lemah. Ada uji potret yang membandingkan keduanya piksel demi piksel.

### Tangan

| Agen | Tangan |
|---|---|
| Model kuat | Sarung tangan putih, jari luwes |
| Model lemah | Sarung tangan rajut, satu jari terlalu besar |
| Kode | Capit kayu |
| AI pengunjung | Tangan bergaris tepi `bulb` dengan nama akunnya di pergelangan |

Tangan rajut harus menggemaskan, bukan bodoh. Pesannya "lebih kecil", bukan "jelek".

## 6. Gerak

| Kejadian | Lama | Cara |
|---|---|---|
| Balon muncul | 160 ms | Skala dari 0,96 |
| Label bergeser | 350 ms | Melambat di akhir, lalu ayun |
| Cap kesepakatan | 220 ms | Sekali tekan |
| Tirai terbuka | 900 ms | Kain berlipat ke atas |
| Koin jatuh | 60 ms per koin | Paling banyak 24 koin; sisanya sebagai angka |

`prefers-reduced-motion`: tirai langsung terbuka, label langsung pindah, koin langsung berupa angka.

## 7. The Lab

Panggung yang sama, siang hari: latar `bulb`, teks `ink`, garis tipis, dan karton sebagai penanda. Boneka hanya muncul di rekaman.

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

## 9. Tanda gagal

Perbaiki bila potret layar memperlihatkan salah satu ini:

- Kalimat menutupi boneka atau tali harga.
- Label harga keluar panggung di 390 px.
- Dua lipatan terlihat seperti tombol.
- Mata pertama kali jatuh ke lampu, bukan ke kalimat.
- The Reckoning terasa seperti tabel.
- Penampilan apa pun membocorkan agen kuat atau lemah sebelum waktunya.
