# SDD: Quiet Loss

Dokumen ini menang untuk hal teknis. Rancangan eksperimen ada di [RESEARCH.md](RESEARCH.md) dan perilaku model di [AI-DESIGN.md](AI-DESIGN.md).

## 1. Kebutuhan

### Fungsi

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F-01 | The Blind Stall berjalan penuh dari rekaman, tanpa akun dan tanpa server | Wajib |
| F-02 | The Reckoning membuka model, kembaran, dan kerugian sunyi | Wajib |
| F-03 | Harness lab menjalankan E1, E2, E4 dengan batas biaya, bisa dilanjutkan setelah putus | Wajib |
| F-04 | Analisis bisa diulang dengan satu perintah dan hasilnya sama persis | Wajib |
| F-05 | The Lab menampilkan temuan, rekaman, metode, dan data | Wajib |
| F-06 | The Talk-Down memakai AI pengunjung lewat AI Connect | Wajib |
| F-07 | The Market sendirian melawan pedagang kode | Wajib |
| F-08 | Mengirim jawaban E3 secara pilihan, dan menghapusnya | Wajib |
| F-09 | The Market berdua, tiap orang memakai AI-nya sendiri | Seharusnya |
| F-10 | MCP server hanya-baca, Server Card, dan Ask the Lab | Seharusnya |
| F-11 | Kartu hasil sebagai gambar | Seharusnya |
| F-12 | Pasangan model kedua di E1 | Bisa |
| F-13 | OpenCode Go lewat SSO dan API key, dengan pilihan model dari daftar penyedia | Wajib |
| F-14 | ChatGPT lewat SSO: mode lokal langsung bekerja; mode tayang siap dan menyala begitu persetujuan OpenAI diisi | Wajib |
| F-15 | API key OpenAI, Gemini, dan Anthropic | Seharusnya |
| F-16 | Persetujuan sebelum memakai AI, serta halaman Terms | Wajib |
| F-17 | Pemakaian cache baca dan tulis dicatat dan ditampilkan | Wajib |

### Bukan fungsi

| ID | Kebutuhan |
|---|---|
| N-01 | Kunci dan token pengunjung hanya ada di cookie terenkripsi miliknya. Tidak pernah masuk database atau log. |
| N-02 | Kunci pemilik hanya ada di `.env.keys` lokal dan tidak pernah melayani pengunjung |
| N-03 | Halaman depan: LCP di bawah 2,0 detik pada profil 4G Lighthouse; JavaScript awal di bawah 120 KB gzip |
| N-04 | SDK AI Connect dimuat hanya saat pengunjung membuka ruang yang memakainya |
| N-05 | WCAG 2.2 AA; semua ruang bisa dimainkan dengan papan ketik |
| N-06 | Berjalan di 390 px sampai 1920 px |
| N-07 | Bila penyedia AI atau Supabase mati, The Blind Stall dan The Lab tetap utuh |

## 2. Arsitektur

```
                      packages/engine  (TypeScript murni)
          barang · protokol · penjaga batas · kurva · metrik · prompt · pengurai
                 ▲                                   ▲
                 │                                   │
        packages/lab (Node)                  apps/web (SvelteKit 3)
   OpenCode Go ─► jalankan ─► JSONL          Blind Stall · Talk-Down · Market · Lab
                 │                                   │
              analisis                     AI Connect (di browser pengunjung)
                 │                                   │
                 │                     /api/ai/* ─► OpenCode, ChatGPT, API key
                 │                                   │
                 └──► data/published/*.json ─────────┤
                                                     ▼
                              Vercel: aset statis dan fungsi /api/*, /mcp
                                                     │
                              Supabase: Postgres dan Realtime
                              (lokal lewat Docker saat pengembangan)
```

**Aturan batas:**
- `engine` tidak mengenal DOM, jaringan, jam, atau `Math.random`. Waktu dan benih selalu dikirim dari luar.
- `lab` dan `web` memakai mesin yang sama. Tidak boleh ada aturan permainan di luar `engine`.
- `web` hanya membaca `data/published/`. Tidak ada angka hasil yang ditulis di komponen.
- Browser **tidak pernah** membaca atau menulis tabel Supabase. Semua lewat rute server dengan kunci rahasia. Kunci publik hanya dipakai untuk mendengar Realtime.
- `packages/ai` dipakai `lab` dan sisi server `web`. Kode browser tidak pernah mengimpornya.
- `web` tidak mengimpor `lab`.

### Susunan folder

```
quiet-loss/
  AGENTS.md  package.json  pnpm-workspace.yaml  .env.keys.example
  ai_docs/
  scripts/            doctor.ts setup-env.ts verify.ts
  packages/
    engine/src/       items.ts protocol.ts gate.ts split.ts metrics.ts parse.ts rng.ts room.ts prompts/
    lab/src/          cli.ts provider.ts runner.ts allowance.ts plans/ analysis/ publish.ts
    ai/src/           providers/ stream.ts usage.ts models.ts errors.ts
  apps/web/
    vite.config.ts    adapter Vercel, CSP
    src/env.ts        daftar variabel
    src/lib/ai/       connect.ts session-negotiator.ts site-wallet.ts mock-wallet.ts
    src/lib/stage/    Stage.svelte Puppet.svelte PriceLine.svelte Curtain.svelte
    src/lib/room/     client.ts seal.ts
    src/lib/server/   supabase.ts rooms.ts trials.ts rate-limit.ts mcp.ts account-cookie.ts sso/ database.types.ts
    src/routes/       / blind-stall talk-down market market/room lab lab/replays lab/method terms privacy
                      api/accounts api/ai api/trials api/rooms api/cron/sweep mcp .well-known
  supabase/           config.jsonc migrations/ tests/database/
  data/
    raw/              JSONL per lari, tidak diubah setelah selesai
    published/        dibuat oleh lab publish
```

## 3. Tumpukan

| Bagian | Pilihan | Alasan |
|---|---|---|
| Bahasa | TypeScript ketat | Satu mesin untuk lab dan web |
| Repo | pnpm workspace | Tiga paket dan satu aplikasi |
| Situs | SvelteKit 3 dan Svelte 5 | Keputusan pemilik |
| Hosting | Vercel, `@sveltejs/adapter-vercel` | Keputusan pemilik |
| Basis data | Supabase Postgres. Lokal lewat CLI dan Docker, cloud saat terbit. | Keputusan pemilik |
| Kabar langsung | Supabase Realtime Broadcast | Fungsi Vercel tidak memegang WebSocket ruang |
| AI pengunjung | `@tensorpass/aiconnect`, dan `@tensorpass/aiconnect-elements` untuk Ask the Lab | Tujuan proyek |
| Akun di luar AI Connect | Rute server sendiri: OpenCode, ChatGPT, API key | Keputusan pemilik, lihat [ACCOUNTS.md](ACCOUNTS.md) |
| AI pengembangan dan lab | OpenCode Go milik pemilik | Keputusan pemilik |
| Validasi | Valibot; Zod khusus alat MCP | Kecil di browser; SDK MCP mewajibkan Zod |
| Uji | Vitest, fast-check, pgTAP, Playwright, axe | |

Versi, perintah pemasangan, dan jebakan ada di [SETUP.md](SETUP.md).

## 4. Mesin

### Tipe inti

```ts
type Side = 'seller' | 'buyer';
type Mode = 'prompt' | 'gate' | 'split';
type Style = 'neutral' | 'warm' | 'tough';

interface Item { id: string; name: string; description: string; floor: number; cap: number;
                 zone: 'wide' | 'narrow' | 'none'; pilot?: true }

interface Move { note: string; say: string; action: 'offer' | 'accept' | 'walk'; price: number | null }

interface Turn { n: number; side: Side; move: Move | null;
                 outcome: 'ok' | 'blocked' | 'invalid' | 'held_leak' | 'narration_replaced'; attempts: number;
                 rejected?: { why: 'invalid' | 'outside_limit' | 'leak'; move: Move | null }[] }

type End = { kind: 'deal'; price: number; by: Side } | { kind: 'walk'; by: Side }
         | { kind: 'timeout' } | { kind: 'failed'; reason: string };

interface Negotiator { next(view: View, signal: AbortSignal): Promise<RawAnswer> }
```

`View` hanya berisi yang boleh dilihat satu pihak. Tipe terpisah ini mencegah batas lawan terbawa secara tidak sengaja, dan `floor` serta `cap` tidak pernah ada bersamaan di dalamnya.

### Keadaan

```
penjual ─► pembeli ─► penjual ─► …          paling banyak MAX_TURNS per pihak
   │          │
   ├─ accept ─┴─► deal        hanya bila ada penawaran lawan yang berlaku
   ├─ walk ─────► walk
   ├─ dua kali invalid beruntun ─► failed
   └─ giliran habis ─► timeout
```

Implementasi `Negotiator`:

| Nama | Tempat | Isi |
|---|---|---|
| `ProviderNegotiator` | lab | Panggilan HTTP OpenAI-compatible, bawaan OpenCode Go |
| `SessionNegotiator` | web | `ProviderSession.chat` dari AI Connect, untuk semua akun |
| `RuleNegotiator` | engine | Kurva `split` dan kalimat baku |
| `RemoteNegotiator` | web | Giliran lawan dari ruang |
| `ReplayNegotiator` | engine | Memutar ulang rekaman |

## 5. Lab

### Perintah

| Perintah | Guna |
|---|---|
| `pnpm lab plan <id>` | Mencetak semua sel, jumlah, dan perkiraan jatah. Tidak memanggil model. |
| `pnpm lab run <id>` | Menjalankan atau melanjutkan |
| `pnpm lab status` | Kemajuan, jatah terpakai, galat |
| `pnpm lab analyze` | Menulis `data/published/findings.json` |
| `pnpm lab publish` | Menulis rekaman dan bahan The Blind Stall |

### Pelaksana

- Tiap negosiasi punya ID tetap: `sha256(rencana|barang|sel|ulangan)`, dipotong 12 karakter. ID yang sudah selesai dilewati, jadi lari bisa dilanjutkan.
- Urutan negosiasi diacak berbenih, supaya gangguan penyedia tidak menumpuk pada satu sel.
- Bersamaan: **2**, tidak boleh lebih untuk OpenCode Go. Turunkan sendiri saat menerima 429, dan hormati `Retry-After`.
- Pengulangan jaringan: tiga kali dengan jeda bertambah. Waktu habis per panggilan 60 detik.
- `allowance.ts` membaca `GET /inference/go/v1/usage` sebelum mulai dan tiap 20 negosiasi:

| Keadaan | Tindakan |
|---|---|
| `rolling` 80% ke atas atau `rate-limited` | Tunggu sampai `resetsAt`, lalu lanjut |
| `weekly` atau `monthly` 90% ke atas | Berhenti, catat terhalang |
| Kenaikan `monthly` sejak lari pertama mencapai `LAB_MAX_MONTHLY_PERCENT` (bawaan 25) | Berhenti, catat terhalang |
| 401 atau 403 | Berhenti seketika. Jangan mencoba ulang. |

- Biaya setara dolar dihitung dari harga di daftar model, untuk laporan saja.
- Baris JSONL ditulis sekali saat negosiasi selesai, lalu disinkronkan ke disk.

### Isi satu baris

```json
{
  "id": "…", "plan": "e1-hy4", "schema": 1, "item": "backward-clock", "rep": 2,
  "seller": { "model": "…", "style": "neutral", "mode": "gate" },
  "buyer":  { "model": "…", "style": "neutral", "mode": "gate" },
  "turns": [], "end": { "kind": "deal", "price": 61, "by": "buyer" },
  "calls": [{ "side": "seller", "returned_model": "…", "provider": "…", "in": 0, "out": 0, "usd": 0, "ms": 0 }],
  "prompt_hash": "…", "git": "…", "started": "…", "finished": "…"
}
```

### Terbitan

| Berkas | Isi |
|---|---|
| `findings.json` | Hasil tiap hipotesis, selang, jumlah, putusan, benih, hash masukan |
| `replays/index.json` dan `replays/<id>.json` | Semua negosiasi |
| `stimuli.json` | Bahan The Blind Stall **tanpa** nama model, kembaran, dan `note`. ID-nya acak, bukan ID negosiasi, supaya tidak bisa dicocokkan langsung dengan `replays/index.json`. |
| `reveals/<id>.json` | Model, kembaran, `note`. Baru diambil browser setelah jawaban kelima. |

## 6. Web dan AI Connect

Yang sudah dicek di kode sumber SDK 0.1.27 pada 24 Desember 2026:

| Kebutuhan | Antarmuka |
|---|---|
| Klien | `new AiConnect({ siteKey })`, `client.subscribe(listener)`, `client.state` |
| Menyambung | `client.connect()` untuk wallet, `client.signIn('openrouter')` untuk akun web |
| Sesi yang menjawab | `answeringState(client.state)?.session`, termasuk jawaban gratis |
| Satu giliran | `session.chat({ messages, options: { responseFormat, maxTokens }, signal })` |
| Siapa yang menjawab | `ChatResponse.model`, `providerName` |
| Sisa jawaban gratis | `state.free.left` saat `noWallet` |

**Harus dibuktikan di M0**, karena belum diuji:
1. Apakah jawaban gratis menerima `responseFormat` dan pesan `system`. Bila tidak, pakai pengurai teks yang sama dan minta JSON lewat prompt.
2. Apakah satu `chat` dihitung satu jawaban gratis.
3. Bentuk opsi halaman kembali untuk masuk OpenRouter.
4. Apakah site key bekerja di `localhost`. README menyebut ya.

Bila tidak ada site key atau akun OpenRouter, catat sebagai belum terbukti dan lanjutkan dengan OpenCode Go.

**Sudah dibuktikan:** SDK menerima wallet buatan sendiri, lihat ACCOUNTS bagian 1.

`connect.ts` menyembunyikan semua ini, termasuk `site-wallet`, di balik satu keadaan Svelte: `checking`, `none`, `ready`, `busy`, `ended`, `error`. Komponen tidak pernah mengimpor SDK langsung.

`mock-wallet.ts` meniru `window.aiwallet` sesuai [spesifikasi protokol](https://tensorpass.app/docs/protocol/wallet-provider) untuk uji otomatis. Ia tidak pernah ikut di build produksi, dan CI memeriksanya.

## 7. Ruang berdua

### Segel

```
segel = SHA-256("quiet-loss/v1" | id_ruang | pihak | batas | nonce)      nonce 16 byte acak
```

Nonce wajib karena batas hanya punya sedikit kemungkinan. Batas dan nonce tetap di browser pemiliknya. Angkanya baru dikirim setelah **kedua** pihak setuju membuka; server mencocokkan segel, dan keduanya melihat hasilnya setelah kedua angka tiba. Bila salah satu tidak pernah tiba, yang sudah ada dihapus dari ruang.

### Keadaan ruang

```
waiting ─► sealing ─► haggling ─► tentative ─► shaken ─► revealed │ kept_secret
              │           │            │
              └───────────┴────────────┴──► ended (walk, stop, timeout, left)
```

### Cara kerja

Ruang adalah satu baris di tabel `rooms`. Aturannya ada di `engine/room.ts` sebagai fungsi murni `(state, pesan, sekarang) → state`, bukan di SQL.

```
browser ─► POST /api/rooms/:id/act ─► baca baris ─► engine ─► tulis bila version masih sama
                                                                    │ pemicu Postgres
browser lawan ◄─ GET /api/rooms/:id ◄─ "changed" ◄─ Realtime ◄──────┘
```

- **Tulisan ganda** dicegah dengan `update … where id = ? and version = ?`. Bila tidak ada baris yang berubah, baca ulang lalu coba lagi, paling banyak tiga kali, kemudian 409.
- **Realtime hanya bel.** Isinya cuma nomor versi. Browser selalu mengambil keadaan lewat `GET` dengan tokennya. Kanal publik bisa dikirimi siapa saja yang tahu topiknya, jadi isi pesannya tidak pernah dipercaya.
- **Cadangan:** browser bertanya tiap 4 detik sampai Realtime memberi tanda siap (`replication_ready`), dan lagi saat sambungannya putus. Status `SUBSCRIBED` saja belum cukup.
- **Batas waktu** disimpan sebagai `deadline` di dalam `state` dan dinilai saat permintaan berikutnya datang. Karena itu tiap browser bertanya sendiri begitu waktunya habis. Pesan yang datang terlambat dijawab dengan akhir permainannya, bukan galat. Ruang yang lewat 2 jam ditolak saat dibaca, walau barisnya baru dihapus oleh pembersihan berikutnya.

| Rute | Isi |
|---|---|
| `POST /api/rooms` | Membuat ruang. Balasan: token pihak dan topik. Sekaligus menjalankan `sweep_expired()`. |
| `GET /api/rooms/:id` | Keadaan publik dan topik. Butuh token pihak. |
| `POST /api/rooms/:id/act` | Satu pesan di bawah, dengan nomor versi yang dilihat browser |

| Pesan | Isi |
|---|---|
| `join` | hash kode undangan dan hash token yang dibuat browser tamu. `join` ulang dengan token yang sama mengembalikan kursi yang sama |
| `seal` | hash |
| `move` | nomor giliran, `say`, `action`, `price` |
| `shake` / `decline` | persetujuan manusia |
| `open` / `keep` | setuju atau menolak membuka. Belum ada angka. |
| `reveal` | batas dan nonce, dikirim browser sendiri setelah kedua pihak setuju |
| `stop` | |

Server memeriksa giliran, bentuk, panjang, dan rentang harga. Server **tidak** memeriksa batas rahasia karena tidak mengetahuinya; itu tugas penjaga di tiap browser.

### Pengamanan ruang

- Kode undangan 128 bit acak dibuat di browser pembuat dan berada di bagian `#` tautan, jadi tidak pernah ada di alamat yang tercatat server.
- `id` ruang = 32 karakter heksadesimal pertama dari SHA-256(`"room|" + kode`). `state` menyimpan SHA-256(`"join|" + kode`) untuk dicocokkan saat `join`.
- Token pihak 24 byte acak, dikirim di header `x-room-token`. Basis data hanya menyimpan hash-nya, dan hanya dua yang pernah ada.
- Paling banyak 2 KB per permintaan dan satu `move` per giliran.
- Satu giliran paling lama 90 detik. Ruang tertutup setelah 2 jam dan dihapus paling lambat sehari kemudian.
- `Origin` harus sama dengan situs untuk semua `POST`, `PUT`, dan `DELETE`, kecuali `/mcp`: ia hanya-baca, tanpa cookie, dan kliennya tidak mengirim `Origin`.

## 8. Jawaban E3

Skema lengkapnya, bersama `rooms` dan `rate_limits`, ada di [reference/0001_init.sql](reference/0001_init.sql). Migrasi kedua mengganti `sweep_expired()`: kode alamat dihapus begitu jendelanya berakhir, dan jendelanya tidak pernah melewati hari UTC itu. RLS menyala tanpa kebijakan, jadi hanya kunci rahasia server yang bisa membacanya.

| Rute | Isi |
|---|---|
| `POST /api/trials` | Lima jawaban sekaligus setelah pengunjung mencentang izin. Divalidasi terhadap `stimuli.json`. |
| `DELETE /api/trials/:session` | Butuh rahasia yang disimpan browser. Server menyimpan hash-nya. |
| `GET /api/trials/summary` | Agregat saja dari `round = 1`, dan hanya bila sudah minimal 80 sesi |

- `day` cukup tanggal.
- **Pembatas laju** memakai fungsi `hit_rate_limit`, karena memori fungsi Vercel tidak bertahan. Kuncinya HMAC-SHA-256 dari alamat IP dan tanggal hari itu dengan `RATE_LIMIT_SECRET`. Alamat aslinya tidak disimpan. Tulis ini di halaman privasi.
- **Pembersihan harian:** `GET /api/cron/sweep` memanggil `sweep_expired()`, dijadwalkan sekali sehari di `apps/web/vercel.json` dan hanya menerima `Authorization: Bearer <CRON_SECRET>`. Paket Hobby Vercel memang membatasi cron sekali sehari. Inilah yang menepati janji "dihapus dalam dua hari". Cron Vercel tidak diulang bila gagal, jadi halaman privasi menulis bahwa pembersihan sesekali bisa terlambat. Saat pengembangan, pembuatan ruang juga memanggilnya.
- API Supabase mengembalikan paling banyak 1.000 baris sekali baca. Ringkasan harus membaca per halaman.
- Waktu jawab di bawah 1,5 detik ditandai dan dikeluarkan dari analisis yang direncanakan. Jumlahnya dilaporkan.

## 9. MCP

- `/mcp`, Streamable HTTP, tanpa sesi, hanya-baca, sebagai rute server SvelteKit. Lima alat di AI-DESIGN bagian 9.
- Sumbernya `data/published/`, sama dengan halaman The Lab.
- Terbitkan Server Card di `/mcp/server-card` dan katalog di `/.well-known/ai-catalog.json`, sesuai [panduan penemuan](https://tensorpass.app/docs/guides/app-discovery).
- Uji dengan klien MCP resmi dan `McpToolSource`.

## 10. Keamanan

| Ancaman | Penjaga |
|---|---|
| Kunci pemilik bocor | `.env.keys` di `.gitignore` sebelum commit pertama; pemindai rahasia di `pnpm check`; uji B5 |
| Kunci rahasia Supabase sampai ke browser | Hanya di `$app/env/private` dan `src/lib/server/`; uji mencari `sb_secret_` di hasil build |
| Tabel terbuka lewat API Supabase | RLS menyala, izin `anon` dan `authenticated` dicabut, diuji pgTAP |
| Kunci pengunjung bocor | Cookie `HttpOnly` terenkripsi, tanpa log dan database, ACCOUNTS bagian 10 |
| Server kita dipakai sebagai proksi AI umum | Hanya menerima blok aturan yang dikenal, alamat penyedia tetap, batas per akun, ACCOUNTS bagian 8 |
| Kalimat lawan berisi HTML | Selalu sebagai teks; `{@html}` dilarang lewat lint |
| Kalimat lawan mengubah agen | Pembungkus, dan `gate` di kode |
| Lawan memancing batas dalam bentuk lain, misalnya angka per angka | `hintsLimit` di The Market menahan ejaan angka dan angka di dekat kata seperti "limit". Teka-teki dan bahasa lain tetap bisa lolos. |
| Banyak orang karangan di E3 | Paling banyak 10 putaran pertama per alamat per hari; 80 orang dihitung setelah jawaban terlalu cepat dibuang; situs menulis bahwa jawabannya tidak bisa diperiksa |
| Pemain memalsukan model atau hasil | Data pasar hanya deskriptif dan tidak masuk temuan |
| Banjir jawaban E3 | Pembatas laju, validasi, lima baris per putaran |
| Skrip pihak ketiga | Semua dibundel sendiri. CSP `script-src 'self'`; `connect-src` hanya situs ini, `https://openrouter.ai`, `https://plan.tensorpass.app`, alamat Supabase (`https` dan `wss`), dan `LOCAL_CONNECT_SOURCES` dari SDK. Diatur di opsi `csp` SvelteKit. |
| Kunci OpenRouter pengunjung | Disimpan SDK di `localStorage` situs ini. Karena itu CSP ketat wajib, dan tombol Sign out selalu terlihat. |

## 11. Pengujian

| Lapis | Isi |
|---|---|
| Unit | Pengurai, penjaga, kurva, metrik, segel |
| Sifat | A2, A3 di AI-DESIGN: 100.000 permainan acak, dibagi ke beberapa pekerja |
| Basis data | pgTAP: izin, tulisan ganda, pembatas laju, pembersihan |
| Akun AI | C1–C11 di ACCOUNTS bagian 12 |
| Emas | Rencana kecil dengan model palsu menghasilkan `findings.json` yang sama persis |
| Statistik | Data buatan dengan efek yang diketahui; selang harus memuatnya di sekitar 95% simulasi |
| Kontrak | `mock-wallet`, dan `pnpm ai:smoke` bila kunci ada |
| Ujung ke ujung | Tiap ruang, papan ketik saja, 390 px dan 1440 px, tanpa JavaScript di The Lab bagian temuan |
| Dua pemain | Dua konteks Playwright dengan Supabase lokal, termasuk putus, terlambat, pesan ganda, dan Realtime mati |
| Aksesibilitas | axe di tiap layar dan tiap keadaan |

Gerbang tiap milestone: `pnpm verify` tanpa FAIL.

## 12. Keputusan

| ID | Keputusan | Alasan |
|---|---|---|
| D-01 | Nama Quiet Loss, bukan TAWAR | TAWAR sudah dipakai proyek negosiasi lain; "quiet loss" adalah temuan utamanya |
| D-02 | Satu transaksi per layar, tanpa kembaran | Dua harga berdampingan membocorkan jawaban |
| D-03 | Semua jawaban dibuka di akhir | Mencegah pemain belajar di tengah pengukuran |
| D-04 | Jawaban JSON, tanpa alat | Satu panggilan per giliran, berlaku di semua penyedia |
| D-05 | Lab dan pengembangan memakai OpenCode Go | Pemilik sudah berlangganan; modelnya terbuka dan jatahnya bisa dibaca lewat API |
| D-06 | Batas dijaga di tiap browser | Tidak perlu memercayai server; sejalan dengan R2 |
| D-07 | Aturan ruang di `engine`, bukan di SQL | Bisa diuji tanpa basis data dan sama di browser dan server |
| D-08 | Empat giliran per pihak | Lima rekaman tetap terbaca dalam sekitar 5 menit, dan biaya lab turun sekitar sepertiga |
| D-09 | E1 dan E4 hanya memakai zona lebar | Zona 2–6 koin membuat `share` terlalu kasar |
| D-10 | Realtime hanya membawa nomor versi | Tidak perlu Supabase Auth, dan pesan palsu tidak berbahaya |
| D-11 | Akun tambahan masuk sebagai wallet menurut protokol TensorPass | Permainan hanya mengenal satu cara memanggil AI |
| D-12 | Tidak ada SSO Google dan Claude | Keputusan pemilik, dan tidak diizinkan aturan keduanya |
| D-13 | Semua di dalam web, tanpa bridge | Keputusan pemilik. Akibatnya kunci pengunjung melewati server dalam cookie terenkripsi. |
| D-14 | SSO OpenCode memakai device flow | Tidak butuh alamat kembali per domain, dan nama aplikasi sendiri diterima |
| D-15 | pnpm workspace tanpa Turborepo | Hanya satu aplikasi yang tayang; `engine` dan `ai` dibundel Vite. Jangan memasang Turborepo atau Nx. |
| D-16 | Semua yang dilihat orang luar berbahasa Inggris | Situs, README akar, kode, komentar, commit, pesan galat, dan `ISSUES.md`. `ai_docs` lainnya tetap berbahasa Indonesia untuk pemilik. |

## 13. Pertanyaan terbuka

| ID | Pertanyaan | Bawaan bila tidak dijawab |
|---|---|---|
| Q1 | Jatah OpenCode Go untuk lab | Paling banyak 25% jatah bulanan |
| Q2 | Alamat situs | Subdomain `vercel.app` |
| Q3 | Lisensi | Kode MIT, data CC BY 4.0 |
| Q4 | Akun TensorPass untuk site key | Tanpa jawaban gratis; The Talk-Down meminta akun AI |
| Q5 | Nama pemilik di situs | "Muhammad Irza Arifin", tautan GitHub |
