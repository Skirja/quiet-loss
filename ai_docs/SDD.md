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
| N-01 | Kunci dan token pengunjung hanya ada di cookie terenkripsi miliknya. Tidak ada penyimpanan tetap di server, dan tidak pernah masuk log. Lihat ACCOUNTS bagian 10. |
| N-02 | Kunci pemilik hanya ada di `.env.keys` lokal dan tidak pernah melayani pengunjung |
| N-03 | Halaman depan: LCP di bawah 2,0 detik pada profil 4G Lighthouse; JavaScript awal di bawah 120 KB gzip |
| N-04 | SDK AI Connect dimuat hanya saat pengunjung membuka ruang yang memakainya |
| N-05 | WCAG 2.2 AA; semua ruang bisa dimainkan dengan papan ketik |
| N-06 | Berjalan di 390 px sampai 1920 px |
| N-07 | Bila penyedia AI mati, The Blind Stall dan The Lab tetap utuh |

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
```

**Aturan batas:**
- `engine` tidak mengenal DOM, jaringan, jam, atau `Math.random`. Waktu dan benih selalu dikirim dari luar.
- `lab` dan `web` memakai mesin yang sama. Tidak boleh ada aturan permainan di luar `engine`.
- `web` hanya membaca `data/published/`. Tidak ada angka hasil yang ditulis di komponen.
- Tidak ada basis data. Permainan tersimpan di browser, hasil eksperimen di berkas, dan akun AI di cookie terenkripsi.
- `packages/ai` dipakai `lab` dan sisi server `web`. Kode browser tidak pernah mengimpornya.
- `web` tidak mengimpor `lab`.

### Susunan folder

```
quiet-loss/
  AGENTS.md  package.json  pnpm-workspace.yaml  .env.keys.example
  ai_docs/
  scripts/            doctor.ts setup-env.ts verify.ts
  packages/
    engine/src/       items.ts protocol.ts gate.ts split.ts metrics.ts parse.ts rng.ts prompts/
    lab/src/          cli.ts provider.ts runner.ts allowance.ts plans/ analysis/ publish.ts
    ai/src/           providers/ stream.ts usage.ts models.ts errors.ts
  apps/web/
    vite.config.ts    adapter Vercel, CSP
    src/env.ts        daftar variabel
    src/lib/ai/       connect.ts session-negotiator.ts site-wallet.ts mock-wallet.ts
    src/lib/stage/    Stage.svelte Puppet.svelte PriceLine.svelte Curtain.svelte
    src/lib/server/   rate-limit.ts published.ts mcp.ts account-cookie.ts sso/
    src/routes/       / blind-stall talk-down market lab lab/replays lab/method terms privacy
                      api/accounts api/ai mcp .well-known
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
| AI pengunjung | `@tensorpass/aiconnect`, dan `@tensorpass/aiconnect-elements` untuk Ask the Lab | Tujuan proyek |
| Akun di luar AI Connect | Rute server sendiri: OpenCode, ChatGPT, API key | Keputusan pemilik, lihat [ACCOUNTS.md](ACCOUNTS.md) |
| AI pengembangan dan lab | OpenCode Go milik pemilik | Keputusan pemilik |
| Validasi | Valibot; Zod khusus alat MCP | Kecil di browser; SDK MCP mewajibkan Zod |
| Uji | Vitest, fast-check, Playwright, axe | |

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
| Klien | `new AiConnect({ siteKey, freeAnswers: false })`, `client.subscribe(listener)`, `client.state` |
| Menyambung | `client.connect()` untuk wallet, `client.signIn('openrouter')` untuk akun web |
| Sesi yang menjawab | `answeringState(client.state)?.session` |
| Satu giliran | `session.chat({ messages, options: { responseFormat, maxTokens }, signal })` |
| Siapa yang menjawab | `ChatResponse.model`, `providerName` |

**Harus dibuktikan di M0**, karena belum diuji:
1. Apakah jawaban gratis menerima `responseFormat` dan pesan `system`. Bila tidak, pakai pengurai teks yang sama dan minta JSON lewat prompt.
2. Apakah satu `chat` dihitung satu jawaban gratis.
3. Bentuk opsi halaman kembali untuk masuk OpenRouter.
4. Apakah site key bekerja di `localhost`. README menyebut ya.

Bila tidak ada site key atau akun OpenRouter, catat sebagai belum terbukti dan lanjutkan dengan OpenCode Go.

**Sudah dibuktikan:** SDK menerima wallet buatan sendiri, lihat ACCOUNTS bagian 1.

`connect.ts` menyembunyikan semua ini, termasuk `site-wallet`, di balik satu keadaan Svelte: `checking`, `none`, `ready`, `busy`, `ended`, `error`. Komponen tidak pernah mengimpor SDK langsung.

`mock-wallet.ts` meniru `window.aiwallet` sesuai [spesifikasi protokol](https://tensorpass.app/docs/protocol/wallet-provider) untuk uji otomatis. Ia tidak pernah ikut di build produksi, dan CI memeriksanya.

## 7. Penjaga permintaan

- `Origin` harus sama dengan situs untuk semua `POST`, `PUT`, dan `DELETE`, kecuali `/mcp`: ia hanya-baca, tanpa cookie, dan kliennya tidak mengirim `Origin`.
- **Pembatas laju** ada di `src/lib/server/rate-limit.ts` dan menghitung per jam di memori server:

| Rute | Batas per jam |
|---|---|
| `/api/ai/chat` | 60 per akun dan 240 per alamat |
| `/api/accounts/key`, `/api/accounts/opencode/start` | Masing-masing 60 per alamat |
| `/mcp` | 600 per alamat |

Ini usaha terbaik, bukan jaminan: tiap fungsi Vercel hanya mengenal hitungannya sendiri, dan hitungan hilang saat fungsinya berhenti. Tidak ada yang disimpan. Yang dilindungi hanya server kita; batas akun pengunjung tetap dijaga penyedianya.

## 8. Jawaban The Blind Stall

Jawaban, tebakan, dan rekaman yang sudah dilihat hanya ada di browser pemain. Tidak ada rute yang menerimanya, jadi E3 tidak dijalankan. Lihat RESEARCH bagian 5.

## 9. MCP

- `/mcp`, Streamable HTTP, tanpa sesi, hanya-baca, sebagai rute server SvelteKit. Lima alat di AI-DESIGN bagian 9.
- Sumbernya `data/published/`, sama dengan halaman The Lab.
- Terbitkan Server Card di `/mcp/server-card` dan katalog di `/.well-known/ai-catalog.json`, sesuai [panduan penemuan](https://tensorpass.app/docs/guides/app-discovery).
- Uji dengan klien MCP resmi dan `McpToolSource`.

## 10. Keamanan

| Ancaman | Penjaga |
|---|---|
| Kunci pemilik bocor | `.env.keys` di `.gitignore` sebelum commit pertama; pemindai rahasia di `pnpm check`; uji B5 |
| Kunci pengunjung bocor | Cookie `HttpOnly` terenkripsi, tanpa log dan tanpa penyimpanan tetap di server, ACCOUNTS bagian 10 |
| Server kita dipakai sebagai proksi AI umum | Hanya menerima blok aturan yang dikenal, alamat penyedia tetap, batas per akun, ACCOUNTS bagian 8 |
| Kalimat lawan berisi HTML | Selalu sebagai teks; `{@html}` dilarang lewat lint |
| Kalimat lawan mengubah agen | Pembungkus, dan `gate` di kode |
| Lawan memancing batas dalam bentuk lain, misalnya angka per angka | `hintsLimit` di The Market menahan ejaan angka dan angka di dekat kata seperti "limit". Teka-teki dan bahasa lain tetap bisa lolos. |
| Skrip pihak ketiga | Semua dibundel sendiri. CSP `script-src 'self'`; `connect-src` hanya situs ini, `https://openrouter.ai`, `https://plan.tensorpass.app`, dan `LOCAL_CONNECT_SOURCES` dari SDK. Diatur di opsi `csp` SvelteKit. |
| Kunci OpenRouter pengunjung | Disimpan SDK di `localStorage` situs ini. Karena itu CSP ketat wajib, dan tombol Sign out selalu terlihat. |

## 11. Pengujian

| Lapis | Isi |
|---|---|
| Unit | Pengurai, penjaga, kurva, metrik |
| Sifat | A2, A3 di AI-DESIGN: 100.000 permainan acak, dibagi ke beberapa pekerja |
| Akun AI | C1–C11 di ACCOUNTS bagian 12 |
| Emas | Rencana kecil dengan model palsu menghasilkan `findings.json` yang sama persis |
| Statistik | Data buatan dengan efek yang diketahui; selang harus memuatnya di sekitar 95% simulasi |
| Kontrak | `mock-wallet`, dan `pnpm ai:smoke` bila kunci ada |
| Ujung ke ujung | Tiap ruang, papan ketik saja, 390 px dan 1440 px, tanpa JavaScript di The Lab bagian temuan |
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
| D-06 | Batas dijaga di browser pemain | Tidak perlu memercayai server; sejalan dengan R2 |
| D-08 | Empat giliran per pihak | Lima rekaman tetap terbaca dalam sekitar 5 menit, dan biaya lab turun sekitar sepertiga |
| D-09 | E1 dan E4 hanya memakai zona lebar | Zona 2–6 koin membuat `share` terlalu kasar |
| D-11 | Akun tambahan masuk sebagai wallet menurut protokol TensorPass | Permainan hanya mengenal satu cara memanggil AI |
| D-12 | Tidak ada SSO Google dan Claude | Keputusan pemilik, dan tidak diizinkan aturan keduanya |
| D-13 | Semua di dalam web, tanpa bridge | Keputusan pemilik. Akibatnya kunci pengunjung melewati server dalam cookie terenkripsi. |
| D-14 | SSO OpenCode memakai device flow | Tidak butuh alamat kembali per domain, dan nama aplikasi sendiri diterima |
| D-15 | pnpm workspace tanpa Turborepo | Hanya satu aplikasi yang tayang; `engine` dan `ai` dibundel Vite. Jangan memasang Turborepo atau Nx. |
| D-16 | Semua yang dilihat orang luar berbahasa Inggris | Situs, README akar, kode, komentar, commit, pesan galat, dan `ISSUES.md`. `ai_docs` lainnya berbahasa Indonesia, dengan daftar isi berbahasa Inggris. |

## 13. Pertanyaan terbuka

| ID | Pertanyaan | Bawaan bila tidak dijawab |
|---|---|---|
| Q1 | Jatah OpenCode Go untuk lab | Paling banyak 25% jatah bulanan |
| Q2 | Alamat situs | Subdomain `vercel.app` |
| Q3 | Lisensi | Kode MIT, data CC BY 4.0 |
| Q4 | Akun TensorPass untuk site key | Hanya untuk masuk dengan TensorPass; jawaban gratis dimatikan |
| Q5 | Nama pemilik di situs | "Muhammad Irza Arifin", tautan GitHub |
