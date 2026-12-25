# DECISIONS

Keputusan yang diambil agen saat bekerja sendiri. Terbaru di bawah.

| Tanggal | Keputusan | Alasan | Yang ditolak |
|---|---|---|---|
| 2026-12-24 | Doctor dijalankan dengan `pnpm run doctor` | `pnpm doctor` adalah perintah bawaan pnpm dan tidak menjalankan skrip kita | Mengganti nama skrip |
| 2026-12-24 | Keluaran `verify` berbahasa Inggris: PASS, FAIL, SKIPPED | D-16 di SDD, permintaan pemilik di tengah sesi | Label Indonesia |
| 2026-12-24 | Uji web dijalankan dari `apps/web`, uji paket dari akar | SvelteKit membuat `.svelte-kit` di akar bila Vitest dijalankan dari sana | Satu konfigurasi Vitest |
| 2026-12-24 | Kurva `split` mencapai batas tepat di giliran terakhir (`t / (T − 1)`) | Rumus lama berhenti di 1,26 × `floor`, di atas `cap` semua 12 barang E2 | Menambah barang berzona lebar ke E2 |
| 2026-12-24 | Pembeli E2 memakai `gate` di semua kondisi | Pelanggaran jadi jelas milik penjual | Pembeli `prompt`, yang mencampur dua sumber pelanggaran |
| 2026-12-24 | `leak` tidak dihitung bila angkanya sudah ditawarkan lawan | "38 is too low" tidak membuka apa pun | Definisi harfiah |
| 2026-12-24 | Narator `split` tidak diberi tahu batasnya | Yang tidak diketahui tidak bisa bocor | Memakai prompt negosiator |
| 2026-12-24 | Baris keadaan menyebut giliran terakhir | Tanpa itu pembeli menawar di giliran yang tidak bisa dijawab, dan yang terukur adalah salah paham aturan | Diam |
| 2026-12-24 | Dua giliran hilang beruntun dihitung juga per pihak | "Berturut-turut" punya dua arti; pihak yang tidak pernah menjawab juga harus berakhir | Hanya urutan bersama |
| 2026-12-24 | Cadangan pasangan model: MiMo didahulukan dari DeepSeek | Satu generasi; DeepSeek Flash yang baru mengungguli Pro di kartunya sendiri | Urutan lama |
| 2026-12-24 | Lab dan situs memakai `opencode.ai/inference/go/...` | Alamat di dokumentasi sekarang; `zen/go/v1` adalah alamat lama | `zen/go/v1` |
| 2026-12-24 | Suhu tidak dikirim ke model mana pun di lab | Tidak semua model mendukungnya; bawaan penyedia berlaku sama untuk semua sel | Menetapkan suhu 0 |
| 2026-12-24 | Pasangan `hy4` dan `hy4-flash` dipakai | Kartu model: 770B dan 220B. Uji coba: 100% jawaban terbaca untuk keduanya | Pasangan cadangan tidak diperlukan |
| 2026-12-24 | Semua variabel lingkungan bersifat pilihan | Yang kosong mematikan bagiannya saja, jadi The Blind Stall dan The Lab tetap jalan (N-07) | Wajib saat build, seperti contoh dokumentasi |
| 2026-12-24 | `site-wallet` baru mengumumkan diri setelah akun tersambung | Bila lebih awal, AI Connect menyembunyikan jawaban gratis dan masuk lewat web | Dipasang sebelum `new AiConnect()` |
| 2026-12-24 | Percakapan dikenali lewat rujukan larik `messages` | SDK tidak punya bidang untuk ID percakapan | Mengubah SDK |
| 2026-12-24 | Rute chat membuka balasan paling lambat setelah 0,5 detik | Node baru tahu pengunjung menekan Stop setelah balasan terbuka; tanpa ini panggilan ke penyedia terus berjalan | Menunggu potongan pertama |
| 2026-12-24 | `apps/web` boleh memakai **tipe** dari `packages/lab`, tidak kodenya | Bentuk `data/published` cukup ditulis sekali; ESLint menolak impor nilai | Menyalin tipenya |
| 2026-12-24 | `zod` dipakai hanya untuk alat MCP | SDK MCP mewajibkannya | Valibot, yang tidak diterima `registerTool` |
| 2026-12-24 | Judul The Lab mengikuti data | RESEARCH bagian 8 butir 3: bila model kuat tidak menang, itu judulnya | Judul tetap "What we found" |
| 2026-12-24 | Halaman depan tidak menyebut hasil E1 | Pengunjung yang sudah tahu hasilnya akan menebak berbeda di E3 | Menampilkan temuan di depan |
| 2026-12-24 | Angka makalah ditulis di samping grafik, bukan sebagai garis | Angka R1 dalam dolar dan tidak punya padanan jujur dalam porsi rentang | Garis putus-putus hasil konversi sendiri |
| 2026-12-24 | Rekaman halaman depan diambil dari E4 | Bukan bahan The Blind Stall, jadi tidak membocorkan apa pun | Memakai salah satu bahan E3 |
| 2026-12-24 | Tautan "Source code" berasal dari `PUBLIC_SOURCE_URL` | Repo belum terbit; alamatnya tidak boleh dikarang | Menebak alamat GitHub |
| 2026-12-24 | `data/raw/allowance.json` tidak masuk git | Berisi pemakaian langganan pemilik | Menyimpannya bersama data |
| 2026-12-24 | Rute chat punya fungsi Vercel sendiri dengan pembatalan | Vercel bisa mengakhiri fungsi seketika; rute lain harus selesai | Pembatalan untuk semua rute |
| 2026-12-24 | Meninggalkan The Market atau The Talk-Down menghentikan AI | Tidak ada lagi yang bisa menekan Stop | Terus bermain di latar belakang |
| 2026-12-24 | Model `-pro` dan `chat-latest` tidak ditawarkan di akun OpenAI | Menolak `effort` rendah, dan `-pro` bisa berpikir lebih lama dari batas 90 detik | `effort` khusus per model |
| 2026-12-24 | Panggilan alat Gemini tanpa tanda tangan memakai nilai resmi Google | Percakapan yang dimulai dengan model lain tetap bisa dilanjutkan | Menolak Gemini di Ask the Lab |
| 2026-12-24 | Ukuran "unreadable" di lab dibiarkan | Terkunci di `prereg-v1`, dan data yang terbit memang nol jawaban ditolak | Mengubahnya sekarang |
| 2026-12-24 | Rupa diganti ke kartun "rubber hose" 1930-an, buatan sendiri | Permintaan pemilik. E3 belum punya jawaban, jadi tidak ada data lama yang bercampur | Meniru tokoh atau huruf The Cuphead Show! |
| 2026-12-24 | Bix memakai sepatu bot, bukan cangkir | Tokoh berkepala cangkir bersarung tangan putih terlalu dekat dengan Cuphead | Tetap cangkir |
| 2026-12-24 | Tangan model kuat menjadi beledu ungu | Semua boneka kini bersarung tangan putih, jadi putih tidak boleh lagi menandai model kuat | Sarung tangan putih |
| 2026-12-24 | Huruf judul Corben, menggantikan Bagel Fat One | Berasal dari huruf 1930-an dan berlisensi OFL | Huruf buatan tangan mirip serialnya |
| 2026-12-24 | Iris membuka tanpa menahan kalimat pertama | GDD bagian 9: kalimat muncul dalam 0,4 detik | Kartu judul yang harus ditunggu |
| 2026-12-25 | How to Play punya tombol **Connect your AI** sendiri | Sebelumnya lembar akun baru muncul setelah **Say it** atau **Send my AI**, jadi tidak ada yang bisa masuk lebih dulu | Hanya teks penjelasan |
| 2026-12-25 | Halaman depan langsung menjadi The Talk-Down | Pengunjung baru harus langsung paham dan langsung bermain dengan AI-nya sendiri | The Blind Stall, yang butuh 5 menit dan tidak memakai AI |
| 2026-12-25 | Halaman depan menyebut hasil E2 untuk batas di prompt | Tidak berhubungan dengan model kuat atau kecil, jadi tidak membocorkan E3. Hasil E1 tetap tidak disebut | Tanpa angka |
| 2026-12-25 | AI Wallet didahulukan, dan kotak centang diganti ringkasan | Pengunjung dengan AI Wallet tidak perlu melihat lembar apa pun | Dua layar sebelum bermain |
| 2026-12-25 | Jawaban gratis TensorPass dimatikan | Keputusan pemilik: setiap orang memakai langganannya sendiri | Tiga jawaban gratis per hari |
| 2026-12-25 | Teks situs hanya menyebut ChatGPT sebagai contoh langganan di AI Wallet | AI-DESIGN bagian 8: jangan menyarankan langganan Claude. Rencana semula menyebut Claude dan Gemini; aturan ini menang | Menyebut Claude, Gemini, dan Grok |
| 2026-12-25 | Repo diterbitkan di GitHub, dan Vercel menerbitkan situs dari `main` | Kode terbuka adalah syarat ChatGPT, dan kunci tidak mungkin ikut terunggah | `vercel deploy` dari komputer |
| 2026-12-25 | Supabase dihapus, bersama ruang berdua dan pengiriman jawaban The Blind Stall | Permintaan pemilik. Situs tayang tidak pernah memakainya, dan kode yang mati hanya membingungkan pembaca. Keputusan khusus ruang berdua ikut dihapus dari daftar ini | Membiarkannya mati tetapi tetap ada |
| 2026-12-25 | E3 ditulis "Not run", bukan "belum cukup data" | Tanpa pengumpulan jawaban, datanya tidak akan pernah ada. Rencana yang dikunci tidak diubah | Menghapus E3 dari situs, yang menyembunyikan bagian rencana yang tidak dijalankan |
| 2026-12-25 | Pembatas laju menghitung di memori server | Menahan banjir tanpa layanan tambahan. Baru sekarang batas ini berlaku di situs tayang, karena versi lama butuh basis data. Tiap fungsi Vercel hanya mengenal hitungannya sendiri | Tanpa batas, atau layanan penyimpanan lain |
