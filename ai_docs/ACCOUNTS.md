# ACCOUNTS: menyambungkan akun AI di dalam web

Dokumen ini menang untuk login, API key, pemilihan model, rute `/api/ai` dan `/api/accounts`, serta cache prompt. Semuanya berada di `apps/web`. Tidak ada program terpisah.

## 1. Pembagian tugas

| Bagian | Tugas |
|---|---|
| **AI Connect** (`@tensorpass/aiconnect`) | Satu antarmuka untuk semua akun: `connect`, `session.chat`, aliran teks, Stop, kode galat. Membawa AI Wallet, SSO OpenRouter, dan SSO TensorPass bila site key terpasang. |
| **Quiet Loss** | Menambah akun yang tidak dimiliki AI Connect: OpenCode, ChatGPT, dan API key |

Akun tambahan itu masuk ke AI Connect sebagai *wallet* di halaman, menurut [protokol terbuka TensorPass](https://tensorpass.app/docs/protocol/wallet-provider). Jadi permainan hanya mengenal satu cara memanggil AI.

```
permainan ─► AI Connect ─┬─► AI Wallet, bila terpasang                   (ekstensi)
                         ├─► OpenRouter, TensorPass                     (bawaan SDK)
                         └─► site-wallet.ts ─► /api/ai/chat ─► OpenCode, ChatGPT, API key
                                                    │
                                             cookie terenkripsi
```

**Sudah dibuktikan** 24 Desember 2026 dengan SDK 0.1.27 dan penyedia tiruan: SDK menerima wallet buatan sendiri, aliran teks, skema JSON, pesan `system`, Stop, dan kode galat berjalan.

## 2. Akun

| Akun | Masuk | Di web publik | Di komputer sendiri |
|---|---|---|---|
| **AI Wallet** | Ekstensi TensorPass, atau aplikasinya di ponsel | Ya, jalan utama | Ya |
| OpenRouter, dan TensorPass bila site key terpasang | SSO lewat AI Connect | Ya | Ya |
| **OpenCode Go** | **SSO** atau API key | Ya | Ya |
| **ChatGPT** | **SSO** | Ya, **setelah disetujui OpenAI**. Sebelum itu lewat AI Wallet. Lihat bagian 5. | Ya |
| OpenAI, Gemini, Anthropic | API key | Ya | Ya |

**Tidak dibuat:** SSO Google dan Claude. Keputusan pemilik, dan aturan keduanya tidak mengizinkannya untuk aplikasi ini. Agen tidak boleh menambahkannya, juga tidak dengan meniru aplikasi lain.

**Jawaban gratis TensorPass dimatikan** (`freeAnswers: false`). Keputusan pemilik 25 Desember 2026: setiap pengunjung bermain dengan akunnya sendiri.

## 3. Persetujuan

Ringkasannya tampil di tempat pengunjung memilih, tanpa kotak centang dan tanpa layar tersendiri: di lembar akun, dan di dekat **Say it** untuk pengunjung dengan AI Wallet, yang tidak pernah melihat lembar itu. Menyambungkan akun berarti setuju. Teksnya di CONTENT bagian Accounts. Kotak centang yang lama dihapus atas permintaan pemilik supaya lebih mudah.

Isi yang wajib ada:
1. Jawaban AI memakai jatah atau saldo akun pengunjung.
2. Kunci atau token disimpan sebagai cookie terenkripsi dan dibuka server hanya untuk meneruskan permintaan.
3. Kalimat yang ditulis dikirim ke penyedia AI yang dipilih.
4. Tautan ke halaman Terms dan Privacy, serta cara memutuskan akun.

Sebelum tombol ditekan, tidak ada permintaan ke rute akun atau AI. Setelah akun pernah tersambung, `localStorage` mengingatnya dengan nomor versi teks, dan ruang mencari akun itu sendiri saat dibuka.

AI Wallet punya jendela izinnya sendiri untuk tiap situs, dan kuncinya tidak pernah melewati server kita.

**Ringkasan ini tidak mengubah aturan penyedia.** Ia menjelaskan apa yang terjadi kepada pengunjung; kewajiban kita kepada OpenAI dan lainnya tetap berlaku.

## 4. SSO OpenCode

Memakai *device flow*, cara yang sama dengan [OpenClaw](https://opencode.ai/docs/console/harnesses/openclaw/). Tidak butuh alamat kembali, jadi berjalan di `localhost`, pratinjau Vercel, dan domain mana pun.

| Langkah | Panggilan |
|---|---|
| 1. Minta kode | `POST https://opencode.ai/console/auth/device/code` dengan `{ "client_id": "quiet-loss", "supports_org_scope": true }` |
| 2. Tampilkan | `user_code`, lalu buka `verification_uri_complete` di tab baru. Alamat relatif diuraikan terhadap `https://opencode.ai/console/`. |
| 3. Tunggu | `POST …/console/auth/device/token` dengan `grant_type: "urn:ietf:params:oauth:grant-type:device_code"`, tiap `interval` detik |
| 4. Selesai | `access_token`, `refresh_token`, `expires_in` |
| 5. Perbarui | Rute token yang sama dengan `grant_type: "refresh_token"`, saat sisa umur di bawah 5 menit |

**Sudah dicek 24 Desember 2026:** langkah 1 menerima `client_id` `quiet-loss` dan membalas kode dengan umur 600 detik dan jeda 5 detik. Pendaftaran terbuka di `/console/auth/oauth/register` juga menerima nama "Quiet Loss (dev)", tetapi rancangan ini tidak memerlukannya.

**Belum dibuktikan:** token hasil login dipakai ke OpenCode Go. OpenClaw melakukannya, tetapi pembuktian di sini membutuhkan login pemilik.

Aturan:
- Jangan pernah memakai `client_id` aplikasi lain.
- Alamat verifikasi harus berasal dari `https://opencode.ai`. Selain itu tolak.
- Tangani `authorization_pending`, `slow_down` (tambah jeda 5 detik), `access_denied`, dan `expired_token`.
- `device_code` disimpan di cookie sementara terenkripsi, tidak pernah dikirim ke halaman.
- Token pembaruan bisa berganti. Simpan yang terbaru dan cegah dua pembaruan bersamaan. Hasilnya diingat 10 menit di memori server, halaman memperbarui sebelum bertanya, dan penolakan pembaruan tidak menghapus cookie: hanya `GET /api/accounts` yang mengakhiri akun.
- Pengunjung tanpa langganan Go mendapat 403. Tampilkan "This workspace has no Go plan" dan tawarkan akun lain.

## 5. SSO ChatGPT

Baca [syaratnya](https://openai.com/policies/sign-in-with-chatgpt-terms/), [alur lokal](https://developers.openai.com/siwc/token-sharing-open-source/sign-in), dan [alur situs](https://developers.openai.com/siwc/website) sebelum menulis kode. **Bangun kedua mode sekarang.** Yang berbeda hanya kapan masing-masing menyala.

| | Mode lokal | Mode tayang |
|---|---|---|
| Dipakai saat | Web dijalankan sendiri di `127.0.0.1` | Situs di Vercel |
| `client_id` | `dynamic_agent_client`, lalu yang diterbitkan untuk akun itu | `OPENAI_SIWC_CLIENT_ID` milik situs |
| Alamat kembali | `http://127.0.0.1:<port>/api/accounts/chatgpt/callback` | `https://<domain>/api/accounts/chatgpt/callback` |
| Rahasia klien | Tidak ada | Menurut jenis klien yang disetujui |
| Menyala | Selalu | Bila `CHATGPT_HOSTED_APPROVED=true` dan ID klien terisi |

**Mengapa mode tayang menunggu persetujuan.** Syarat OpenAI per 4 November 2026 mewajibkan pemakaian langganan ChatGPT berasal dari perangkat pengguna atau server yang hanya dikendalikan pengguna itu. Untuk aplikasi yang dihosting, OpenAI meminta pengembang mengajukan formulir lebih dulu. Kewajiban itu ada pada kita sebagai pembuat aplikasi, jadi centang pengunjung tidak menggantikannya. Memaksanya tanpa izin juga tidak bekerja, karena alur lokal hanya mau kembali ke `127.0.0.1`.

**Agen tidak boleh menyalakan `CHATGPT_HOSTED_APPROVED`.** Rute server menolak mode lokal bila `VERCEL` ada, dan menolak mode tayang bila nilainya bukan `true`.

### Tombolnya selalu ada

| Keadaan | Yang terjadi saat **Continue with ChatGPT** ditekan |
|---|---|
| Web di komputer sendiri | Langsung ke login ChatGPT. Dari `localhost`, pindah dulu ke `127.0.0.1`. |
| Web tayang, sudah disetujui | Langsung ke login ChatGPT |
| Web tayang, belum disetujui | Panel dengan tiga jalan: AI Wallet, API key OpenAI, atau menjalankan web sendiri |

AI Wallet milik TensorPass punya login ChatGPT sendiri dan sudah menjadi bagian AI Connect. Quiet Loss hanya menampilkannya sebagai pilihan dan tidak pernah memegang tokennya.

### Rincian

| Hal | Nilai |
|---|---|
| Otorisasi | `https://auth.openai.com/api/accounts/authorize` dengan PKCE, `state`, dan `nonce` baru |
| Khusus mode lokal | `agent_name_hint=Quiet Loss`, `ext_agent_host_id=urn:uuid:…` yang disimpan |
| Cakupan | `openid profile email offline_access resource.invoke chatgpt.tokens.use.direct` |
| Sumber daya | `https://api.openai.com/v1` |
| Token | `POST https://auth.openai.com/api/accounts/oauth/token` |
| Model | `GET https://api.openai.com/v1/models`, tampilkan yang `visibility: "list"` |
| Jawaban | `POST https://api.openai.com/v1/responses` dengan `store: false` dan `stream: true`, dibaca sampai `response.completed` |

- Pesan `system` ditolak. Kirim aturan lewat `instructions`.
- `max_output_tokens`, `temperature`, dan `top_p` tidak didukung. Potong jawaban di kode.
- Periksa bahwa cakupan yang diberikan memuat `chatgpt.tokens.use.direct`. Tanpa itu, akun masuk tetapi tidak bisa menjawab.
- Nama dan email dari token identitas tidak disimpan. Repo harus open source.
- Agen menguji kedua mode dengan server OAuth tiruan dan menandainya "belum diuji dengan akun asli". Cakupan untuk mode tayang bisa berubah saat OpenAI memberi persetujuan; tulis itu di `DEPLOY.md`.

## 6. API key

| Penyedia | Alamat tetap |
|---|---|
| OpenCode Go | `https://opencode.ai/inference/go/openai/v1` untuk chat; daftar model dan jatah di `https://opencode.ai/inference/go/v1`. `zen/go/v1` adalah alamat lama. |
| OpenAI | `https://api.openai.com/v1` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` |
| Anthropic | `https://api.anthropic.com/v1` |

- Pengunjung **tidak bisa** mengisi alamat sendiri. Itu akan membuat server memanggil alamat mana pun.
- Kolomnya `type="password"`, `autocomplete="off"`, dikirim sekali lewat `POST`, lalu dikosongkan.
- Kunci diperiksa dengan mengambil daftar model. Kunci Go yang salah masih bisa melihat daftar model, jadi pemeriksaan Go memakai `GET https://opencode.ai/inference/go/v1/usage`.

## 7. Memilih model

Setelah tersambung, `GET /api/ai/models` mengambil daftar dari penyedia, seperti di OpenCode.

- OpenCode Go: `GET https://opencode.ai/inference/go/v1/models`. Berisi 42 model saat dicek, 34 di antaranya `type: "chat"`. Tampilkan hanya yang `chat`.
- Tiap baris: nama, harga masuk, baca cache, tulis cache, keluar, dukungan JSON, dan perkiraan jatah untuk satu permainan.
- Kotak cari, dan bagian "Good and cheap" di atas untuk empat model di bawah.
- Pilihan disimpan per penyedia di cookie yang sama. Model yang hilang dari daftar diganti bawaan dengan pemberitahuan.
- Daftar di-cache server 10 menit.

### Model murah untuk uji

| Model | ID | Penalaran terendah | Masuk | Baca cache | Tulis cache | Keluar | Jatah bulanan Go |
|---|---|---|---|---|---|---|---|
| Hy4.1 Flash, **bawaan** | `hy4-flash` | `none` | 0,07 | 0,003 | Otomatis | 0,281 | US$100 |
| DeepSeek V4.1 Flash | `deepseek-v4.1-flash` | `low` | 0,15 | 0,003 | Otomatis | 0,60 | US$100 |
| Muse Ember 1.1 | `muse-ember-1.1` | `minimal` | 0,07 | 0,002 | Otomatis | 0,35 | US$60 |
| Kimi K3.2 Flash | `kimi-k3.2-flash` | `low` | 0,30 | 0,006 | 0,30 | 1,20 | US$15 |

Harga dalam US$ per juta token, dari daftar model 24 Desember 2026. "Otomatis" berarti tidak ada harga tulis tersendiri.

- **DeepSeek** membutuhkan wilayah **Global** di Settings › Privacy OpenCode.
- **Muse Ember** hanya tersedia di wilayah yang diizinkan Meta. Bila ditolak dari sini, catat dan lewati.
- **Kimi** paling cepat menghabiskan jatah. Pakai hanya untuk uji singkat.
- Penalaran selalu dikirim eksplisit pada nilai terendah di tabel, karena bawaan Kimi adalah `high`.

`pnpm ai:smoke` menjalankan satu percakapan empat giliran per model dan mencetak: jawaban sah, waktu, token masuk, baca cache, tulis cache, keluar.

## 8. Memanggil AI

`POST /api/ai/chat` menerima `messages`, `options`, `conversation`, dan membalas NDJSON berisi `event` lalu satu `result` atau `error`, mengikuti `ChatEvent` dan `ChatResponse` milik SDK.

| Hal | Aturan |
|---|---|
| Rute penyedia | `/chat/completions` untuk semua model Go. Dokumentasinya menyebut Console menerjemahkan model yang aslinya memakai API lain; buktikan dengan Muse Ember. |
| Header Go | `Authorization`, `User-Agent: quiet-loss/<versi>`, `x-opencode-session: <conversation>` |
| Tanpa sesi | Go membalas 400 `MissingSessionID`, sudah dicek |
| Bersamaan | Satu panggilan per akun |
| Stop | Di Vercel, rute ini punya fungsi sendiri dengan `supportsCancellation`; tanpa itu putusnya pengunjung tidak pernah sampai |
| Batas | `maxTokens` 700 ditambah 3.000 untuk model yang selalu bernalar, badan 32 KB (512 KB untuk Ask the Lab, yang mengirim ulang seluruh percakapan), 60 panggilan per jam per akun dan 240 per alamat, dihitung di memori server (SDD bagian 7) |

**Bukan proksi umum.** Server menolak permintaan yang pesan `system` pertamanya tidak **memuat** salah satu blok aturan tetap dari `engine`. Untuk Ask the Lab, SDK membungkus petunjuk dengan tanda acak, jadi yang dicari adalah isinya. `tools` hanya diterima untuk Ask the Lab dan hanya lima nama alat di AI-DESIGN bagian 9. Ini melindungi akun pengunjung dan memenuhi larangan OpenAI membuka API umum.

### Galat

| Dari penyedia | `status` | `code` |
|---|---|---|
| 401 | 401 | `account_key_invalid`, atau `account_signed_out` untuk SSO |
| 402 | 402 | `account_no_credit` |
| 403 | 403 | `provider_refused` |
| 429 | 429 | `account_limit`. Kode `insufficient_quota` dan `credit_balance_exhausted` menjadi 402 `account_no_credit` |
| 5xx | 502 | `provider_down` |
| Tidak terhubung | 502 | `provider_unreachable` |
| Putus di tengah | 502 | `answer_interrupted` |

### Jebakan yang sudah ditemukan

1. **Stop di tengah aliran** melempar `AbortError` setelah header terkirim. Bungkus seluruh perulangan pembaca. Tanpa itu proses server mati.
2. Token pemakaian hanya datang bila `stream_options.include_usage` dikirim, di potongan terakhir dengan `choices` kosong.
3. Potongan aliran bisa terbelah di tengah baris atau karakter. Pakai `TextDecoder` dengan `stream: true`.
4. Ambil nama model dari potongan jawaban, bukan dari permintaan.

## 9. Cache prompt

Susunan pesan selalu sama, dari yang paling tetap ke yang paling baru:

```
[aturan tetap] [peran, barang, batas, gaya] [riwayat lama] [pesan terbaru]
 sama di semua   sama selama percakapan       hanya bertambah   baru
```

1. Aturan tetap berada di awal dan **identik** untuk penjual, pembeli, dan semua barang. Jangan menaruh tanggal, ID, atau nomor giliran di sana.
2. Riwayat hanya ditambah di belakang. Jangan meringkas atau mengubah pesan lama.
3. `conversation` tetap sama dari awal sampai akhir satu negosiasi, dan berbeda untuk tiap pihak.
4. Model dengan harga tulis cache tersendiri, misalnya Claude dan Qwen, mungkin memerlukan penanda `cache_control`. Baca dokumentasi penyedianya; jangan menebak.

**Pencatatan.** Go melaporkan `usage.opencode.tokens` dengan `input`, `output`, `reasoning`, `cache_read`, `cache_write_5m`, dan `cache_write_1h`. Simpan semuanya di data lab. Untuk penyedia lain, isi yang tersedia dan tulis `null` untuk yang tidak dilaporkan, bukan 0.

SDK AI Connect hanya punya `cachedInputTokens`. Isi dengan `cache_read`. Angka tulis dikirim terpisah di `result.meta` dan ditampilkan di panel pengembang serta The Lab.

**Belum diketahui:** prompt awal kita hanya sekitar 700 token dan mungkin di bawah batas minimum cache penyedia. `pnpm ai:smoke` harus menampilkan `cache_read` di giliran 2–4. Bila tetap 0, laporkan apa adanya. **Jangan** memanjangkan prompt hanya supaya masuk cache.

## 10. Penyimpanan dan keamanan

| Hal | Aturan |
|---|---|
| Tempat | Cookie `__Host-ql_account`: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`. Di pengembangan tanpa awalan `__Host-`. |
| Isi | Penyedia, kunci atau token, model pilihan, waktu dibuat |
| Enkripsi | AES-256-GCM dengan kunci turunan dari `ACCOUNT_COOKIE_SECRET`, nonce acak, dan nomor versi |
| Umur | 12 jam. Tidak ada "ingat saya". |
| Ukuran | Bila melebihi 3.500 byte, pecah menjadi beberapa cookie bernomor |
| Penyimpanan di server | Tidak ada penyimpanan tetap untuk kunci, token, atau kalimat ke AI. Token yang baru diperbarui tinggal paling lama 10 menit di memori server (bagian 4) |
| Log | Hanya waktu, penyedia, model, jumlah token, status. Tidak pernah badan permintaan. |
| Lintas situs | Semua `POST` dan `DELETE` memeriksa `Origin` |
| Memutuskan | `DELETE /api/accounts` menghapus cookie, dan mencabut token bila penyedianya menyediakan caranya |

Kunci milik pemilik situs **tidak pernah** melayani pengunjung. [Syarat OpenCode](https://opencode.ai/legal/terms-of-service) melarang membagikan kunci atau akun.

### Pemakaian OpenCode Go

Go dirancang untuk agen coding dan lalu lintasnya dipantau. Memanggilnya dari aplikasi didokumentasikan, tetapi negosiasi bukan pemakaian yang khas. Karena itu: identitas jujur, tidak lebih dari dua panggilan bersamaan di lab, tidak menghindari batas, dan berhenti saat menerima 403.

## 11. Rute

| Rute | Guna |
|---|---|
| `GET /api/accounts` | Penyedia tersambung, model, cara masuk. Tidak pernah kuncinya. |
| `POST /api/accounts/key` | Menyimpan API key |
| `POST /api/accounts/opencode/start` dan `/poll` | SSO OpenCode |
| `GET /api/accounts/chatgpt/start` dan `/callback` | SSO ChatGPT, mode lokal dan mode tayang |
| `DELETE /api/accounts` | Memutuskan |
| `GET /api/ai/models`, `PUT /api/ai/model` | Daftar dan pilihan model |
| `POST /api/ai/chat` | Memanggil AI |

`site-wallet.ts` mengumumkan diri lewat event `aiwallet:announce` **setelah** akun tersambung. Bila lebih awal, AI Connect berhenti menawarkan masuk lewat web. Bila AI Wallet asli sudah ada, objeknya tidak bisa diganti; `connect.ts` lalu memakai sesi `site-wallet` secara langsung dan pengunjung memilih salah satu.

## 12. Pengujian

| ID | Uji | Lulus bila |
|---|---|---|
| C1 | SDK asli → `site-wallet` → `/api/ai/chat` → penyedia tiruan | Aliran sama dengan hasil akhir |
| C2 | Stop di potongan pertama, tengah, akhir | Server tetap menjawab permintaan berikutnya |
| C3 | Asal salah, tanpa cookie, cookie diubah, cookie kedaluwarsa, badan besar, `system` asing | Ditolak dengan kode yang benar |
| C4 | Semua baris tabel galat | `status` dan `code` sampai ke SDK |
| C5 | Kunci palsu dicari di balasan, HTML, log, dan hasil build | Tidak ditemukan |
| C6 | Aliran terbelah di tiap posisi byte | Hasil selalu sama |
| C7 | SSO OpenCode dengan server tiruan: berhasil, ditolak, kedaluwarsa, `slow_down`, token diperbarui | Semua keadaan UI benar |
| C8 | SSO ChatGPT dengan server tiruan: mode lokal, mode tayang disetujui, mode tayang belum disetujui, mode lokal di lingkungan `VERCEL` | Dua pertama berhasil; ketiga membuka panel; keempat ditolak |
| C9 | Tombol belum ditekan | Tidak ada permintaan ke rute akun atau AI |
| C12 | AI Wallet tiruan: sudah mengizinkan, belum mengizinkan, menolak, dan jendelanya hilang | Dua pertama bermain tanpa lembar; dua lainnya membuka lembar, dan kalimatnya tetap ada |
| C10 | Empat giliran dengan penyedia tiruan yang mencatat awalan pesan | Awalan tiap giliran sama persis dengan giliran sebelumnya |
| C11 | `pnpm ai:smoke` dengan kunci pemilik | Hasil keempat model dilaporkan, termasuk yang ditolak |
