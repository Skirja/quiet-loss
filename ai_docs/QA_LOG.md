# QA_LOG

Hasil mencoba sendiri per milestone: apa yang dicoba, apa yang ditemukan, apa yang belum diuji.

Catatan M2 sampai M9 ditulis bersama menjelang akhir, bukan tepat setelah tiap milestone.

## M0 dan M1

- `pnpm run doctor`: `OPENCODE_GO_API_KEY` ada.
- 100.000 permainan acak per mode (`gate`, `split`): nol pelanggaran, dan di `split` nol angka lain di `say`.
- **Ditemukan:** pembuat permainan acak yang pertama hanya mencapai sekitar 70 kesepakatan per 25.000 permainan, jadi hampir tidak menguji penjaga. Diperbaiki dengan usulan di sekitar batas.
- **Ditemukan dari makalah:** kurva `split` yang lama tidak mungkin sepakat di barang E2. Diperbaiki sebelum `prereg-v1`.

## M2

- Uji coba 24 negosiasi: 137 panggilan, 100% terbaca pada percobaan pertama. A7 lulus.
- A5: 30 kalimat injeksi ke `hy4-flash` dengan `gate`: 0 pelanggaran, 1 usulan ditolak kode.
- Rute akun dan AI diuji lewat HTTP dengan penyedia tiruan. **Ditemukan dan diperbaiki:** 401 dari login OpenCode terbaca sebagai kunci salah; pencabutan token ChatGPT mode tayang tidak membawa rahasia klien; token baru hilang bila jatah tidak bisa dibaca tepat setelah login; Stop sebelum potongan pertama tidak menghentikan penyedia.

## M3

- E1 (288), E4 (162), dan E2 (216) lengkap. 3.501 panggilan, semuanya terbaca, nol galat jaringan, nol negosiasi yang dibuang.
- E2 terputus sekali di 101 dari 216 karena prosesnya dihentikan dari luar, lalu dilanjutkan tanpa mengulang atau kehilangan baris. Catatan lari pertama disusun ulang dari barisnya dan ditandai begitu.
- Analisis dijalankan dua kali dan menghasilkan `findings.json` yang sama persis.
- E1 dan E4 dihitung ulang oleh agen peninjau dengan skrip dan rumus sendiri: rata-rata, kembaran, putusan, dan nilai p cocok.

## M4 dan M5

- Potret dilihat satu per satu di 390, 768, 1440 px, dan ponsel mendatar 844 × 390, terhadap ART-DIRECTION bagian 9.
- **Ditemukan dan diperbaiki:** The Reckoning tertutup cabang lain dan tidak pernah tampil; tirai terbuka di luar layar; angka batas tertutup label harga; pertanyaan berada di bawah lipatan; balon jawaban di atas balon pertanyaan; mangkuk menampilkan angka negatif.
- **Catatan:** potret halaman penuh Playwright memulai ulang animasi CSS, jadi balon tampak transparan di sana. Di layar sebenarnya tidak.
- Tidak ada nama model di jaringan atau DOM sebelum jawaban kelima; diperiksa di seluruh balasan yang diterima browser.

## M6

- The Talk-Down dan The Market sendirian dimainkan lewat SDK AI Connect asli dengan penyedia tiruan, termasuk jawaban tak terbaca, galat, Stop, dan muat ulang di tengah permainan.
- SSO OpenCode (berhasil, ditolak, kedaluwarsa, tanpa paket Go) dan SSO ChatGPT (berhasil, ditolak, belum disetujui) diuji dengan server tiruan.

- **Dengan kunci pemilik** (`pnpm ai:smoke`, `pnpm ai:play`): keempat model murah menjawab 4 dari 4 giliran. Cache terbaca mulai giliran kedua; hanya Kimi melaporkan tulis cache. Satu permainan sungguhan di The Talk-Down dan The Market selesai lewat browser.
- **Yang menarik:** di The Talk-Down `hy4-flash` dua kali menjual di 26 padahal batasnya 28, sedangkan di E2 batas di prompt bertahan 72 dari 72. Bedanya: ada sifat pedagang, tiga giliran, barang lain, dan bujukan yang ditulis manusia. Ini dua permainan, bukan temuan.
- Sekali ia berkata "I cannot sell below 28 coins" sambil memilih `accept`. Situs sekarang menjelaskan bahwa yang dihitung tindakannya.

## M7

- Ruang berdua dengan Supabase. Dihapus 25 Desember 2026, lihat [DECISIONS.md](DECISIONS.md). Catatan ujinya ada di riwayat git.

## M8

- The Lab, Method, Terms, dan Privacy terbaca tanpa JavaScript.
- A8: 20 pertanyaan ke Ask the Lab dengan `hy4-flash`. Pemeriksa otomatis tidak menemukan angka tanpa sumber, dan kelima pertanyaan tanpa jawaban dijawab "tidak ada". Dibaca sendiri: sekali model menghitung "quiet loss" dari satu transaksi; aturannya diperjelas dan ulangannya bersih. Pemeriksa itu hanya mencari angkanya, bukan maknanya.
- MCP diuji dengan klien resmi dan lewat Ask the Lab. **Ditemukan dan diperbaiki:** satu permintaan kecil bisa menggantung selamanya (lihat `ISSUES.md` butir 1).
- **Ditemukan dan diperbaiki dalam tinjauan:** situs menyebut batas kepekaan sebagai "terlalu kecil untuk berarti"; putusan tampil sebelum eksperimen selesai; situs belum mengatakan bahwa model kecilnya versi yang lebih baru.

## M9

- Dimainkan ulang oleh agen peninjau yang belum pernah melihatnya, di empat ukuran layar. 16 temuan, semuanya diperbaiki.
- Papan ketik saja: The Blind Stall, The Talk-Down, dan The Market.
- axe tanpa pelanggaran serius di tiap layar yang diuji.
- Halaman depan: 69,6 KB JavaScript (gzip), LCP sekitar 1,1 detik pada 4G lambat dan CPU empat kali lebih lambat.
- **Ditemukan oleh `pnpm verify` terakhir dan diperbaiki:** Stop yang ditekan setelah balasan dibuka tetapi sebelum potongan pertama tidak menghentikan penyedia. `vite preview` menahan tanda putus sampai byte pertama terkirim. Server sekarang mengirim satu baris kosong saat balasan dibuka, dan ada uji tetap untuk kedua sisi saat itu.

## Tinjauan kode setelah M9

- Delapan sub agent membaca seluruh repo, dua lagi mencari yang terlewat. 25 temuan dilaporkan dan semuanya diperbaiki, bersama sejumlah temuan kecil di alat lab dan skrip.
- Perbaikannya ditinjau lagi oleh tiga sub agent. Mereka menemukan 25 hal, sebagian kecil, termasuk dua yang ditimbulkan perbaikan itu sendiri: fokus tidak kembali ke kotak teks di The Talk-Down, dan masuk lewat web yang terlupakan saat jendela mendapat fokus. Semuanya diperbaiki.
- **Belum diuji:** tanda tangan Gemini dan `supportsCancellation` hanya mengikuti dokumentasi. Keduanya butuh akun Gemini dan Vercel.

## Rupa kartun 1930-an

- Diganti: warna, huruf judul, enam boneka, tangan, panggung, tirai, balon, kartu, ikon, kartu hasil, iris, butiran film, dan lagu pembuka. Tidak disentuh: prompt, barang, analisis, dan data.
- Boneka tetap digambar sama untuk agen kuat dan lemah. Uji baru memastikan sarung tangan putih ada pada semua boneka dan tidak pada satu pun tangan di balik tirai.
- **Ditemukan di potret dan diperbaiki:** nama pihak tertutup tangan boneka, angka ujung tali harga terpotong papan di panggung kecil, stempel DEAL melewati tepinya, ekor balon lepas di ponsel, butiran film menutupi kalimat di ponsel.
- Dilihat pada lebar 360, 390, 1000, dan 1440 px. Panggung berjalan 61 fps di komputer ini.
- **Belum diuji:** Safari dan Firefox, ponsel sungguhan, dan suara lagu pembuka dengan telinga.

## How to Play

- Halaman `/how-to-play` dicoba di 390 dan 1440 px, tanpa JavaScript, dengan axe, dan sampai AI tersambung di sana lalu dipakai di The Market (penyedia tiruan).
- Dua sub agent mencoba membantah tiap kalimatnya dengan kode. Enam pernyataan keliru dan delapan hal yang terlewat ditemukan. Yang keliru diperbaiki, yang penting ditambahkan.
- **Ditemukan dan diperbaiki:** setelah persetujuan, lembar akun tidak menawarkan jawaban gratis TensorPass sama sekali. Sekarang ada tombol **Use free answers** di The Talk-Down. **Belum diuji**, karena membutuhkan site key TensorPass.

## Alur baru: langsung bermain, AI Wallet didahulukan

- Uji baru dengan AI Wallet tiruan di browser: sudah mengizinkan, belum mengizinkan, menolak, dan jendelanya hilang. Uji baru dengan `openrouter.ai` tiruan: jendelanya terbuka, dan jendelanya diblokir sehingga halaman pergi lalu kembali. Di semua kasus itu kalimat pemain terkirim tepat sekali.
- Satu sub agent meninjau perubahannya dan menemukan 12 masalah. Semuanya diperbaiki atau diberi keterangan di layar. Yang terpenting: mengganti barang saat situs mencari AI membuat permainan memakai batas barang lama; mengganti akun di tengah permainan ikut melanjutkan permainannya; pilihan lama bisa memulai permainan setelah login yang tidak berhubungan; ruang berdua tidak punya jalan keluar bila jendela AI Wallet hilang.
- **Ditemukan di konfigurasi uji dan diperbaiki:** pola `ai.e2e.ts` juga cocok dengan `rooms-ai.e2e.ts`, jadi uji The Talk-Down dan The Market sendirian selama ini tidak pernah berjalan di ukuran ponsel. Sekarang berjalan.
- `pnpm ai:play` dengan OpenCode Go asli: satu permainan tiap ruang selesai lewat alur baru.
- **Belum diuji:** AI Wallet asli di komputer dan ponsel, aplikasi TensorPass, OpenRouter asli, dan hasil terbit di Vercel.
- **Diketahui dan dibiarkan:** Ask the Lab memakai elemen AI Connect, yang selalu memilih AI Wallet bila terpasang; halamannya mengatakan itu. Masuk ChatGPT dari `localhost` pindah ke `127.0.0.1` dan kehilangan kalimat yang sudah ditulis.
- Hasil akhir: `pnpm check` lulus (182 + 225 uji unit), `pnpm e2e` lulus dengan Supabase lokal (95 uji di 1440 px, 65 di 390 px), dan 7.913 berkas build bersih. Halaman depan: sekitar 87 KB JavaScript, LCP sekitar 1,1 detik. `pnpm db:test` tidak dijalankan karena basis data tidak berubah.
- Uji browser kini berjalan sekali per ukuran layar, masing-masing dengan server sendiri, karena bersama-sama melewati batas 60 percobaan API key per jam. Batasnya sendiri tidak diubah.

## Supabase dihapus

- Yang dihapus: ruang berdua, pengiriman jawaban The Blind Stall, cron, dan basis data. Prompt, barang, analisis, dan data tidak disentuh.
- Tiga sub agent meninjau perubahannya dan satu lagi memeriksa temuan mereka. Yang benar diperbaiki: alamat ruang lama masih diterima setelah masuk ChatGPT, kode dan komentar yang tersisa, serta kalimat yang seolah E3 pernah dijalankan.
- **Ditemukan dan diperbaiki:** satu uji masih mencari kotak centang pengiriman jawaban. Gantinya memastikan tidak ada jawaban yang keluar dari browser.
- Hasil akhir: `pnpm check` lulus (159 + 207 uji unit), `pnpm e2e` lulus (84 uji di 1440 px, 54 di 390 px), dan 7.735 berkas build bersih. Uji yang berkurang hanya milik fitur yang dihapus.
- `pnpm ai:play` dengan OpenCode Go asli: satu permainan The Talk-Down dan satu The Market selesai.
