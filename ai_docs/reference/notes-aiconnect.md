# Catatan sumber: AI Connect (TensorPass) 0.1.27

Dibaca 24 Desember 2026. Dipakai untuk `connect.ts`, `site-wallet.ts`, `mock-wallet.ts`, `/mcp`, dan Ask the Lab.

Tanda: **[KODE]** dibaca di paket npm 0.1.27, **[DOK]** dibaca di dokumen resmi, **[SIMPULAN]** diturunkan dari kode dan belum dijalankan, **NOT READ** belum dibaca. Tidak ada permintaan ke gateway TensorPass, tidak ada login, dan kode paketnya tidak dijalankan.

## 0. Yang paling penting

1. **Jangan memasang `site-wallet` ke `window.aiwallet` sejak awal.** Begitu ada wallet, `state` tidak pernah lagi `noWallet`, sehingga jawaban gratis hilang. Umumkan wallet itu lewat event `aiwallet:announce` **setelah** akun situs tersambung. Lihat bagian 5.
2. **SDK tidak membawa ID percakapan.** `ChatRequest` dan `WalletChatParams` tidak punya bidang untuk `conversation`. Header `x-opencode-session` butuh jalan lain. Lihat bagian 6.
3. **`providerName` tidak ada di `ChatResponse`.** Ambil dari `onStart` atau dari `ConnectedState`.
4. **`<aiconnect-chat>` membuat klien sendiri**, terpisah dari klien situs. Tidak ada properti `client`. Lihat bagian 10.
5. **Satu `chat` yang pesan terakhirnya bukan hasil alat dihitung satu jawaban gratis**, termasuk panggilan ulang karena JSON rusak.
6. **CSP di SDD kurang `style-src` dan `img-src data:`** untuk `<aiconnect-chat>`. Lihat bagian 9.
7. **Site key langsung mengirim beacon** ke `plan.tensorpass.app` saat klien dibuat, sebelum pengunjung menyetujui apa pun.

## 1. `new AiConnect(options)` [KODE]

```ts
export interface WebAccountOptions {      // diekspor sebagai AiConnectOptions
    siteKey?: string;
    freeAnswers?: boolean;                // bawaan: menyala bila ada siteKey
    devId?: string;                       // alamat dompet Solana/Bitcoin penerima bagi hasil; jangan diisi
    planGateway?: string;                 // bawaan https://plan.tensorpass.app
    openRouterModel?: string;             // bawaan 'openrouter/auto'
    planLevel?: PlanLevel;                // 'quick' (bawaan) | 'smart' | 'expert'
    signInCallback?: string;              // path atau URL seasal; bawaan halaman itu sendiri
}
```

Anggota publik yang kita pakai:

```ts
constructor(options?: AiConnectOptions);
get state(): ConnectionState;
subscribe(listener: (state: ConnectionState) => void): () => void;
connect(): Promise<void>;
disconnect(): Promise<void>;
get webAccounts(): WebAccountId[];                  // 'tensorpass' (bila ada siteKey), lalu 'openrouter'
signIn(account: WebAccountId): Promise<void>;
cancelSignIn(): void;
signOut(): Promise<void>;
answerWith(source: 'wallet' | 'web'): void;
settledState(signal?: AbortSignal): Promise<ConnectionState>;
get walletHost(): WalletHost | null;                // 'extension' | 'app' | 'local'
get installUrl(): string;
readonly fetch: WalletFetch;                        // untuk SDK AI lain; tidak kita perlukan
```

- `subscribe` **tidak** memanggil pendengar dengan keadaan saat ini. Baca `state` dulu. Dokumen Svelte resmi memakai `createSubscriber` dari `svelte/reactivity`.
- Di server (tanpa `window`) klien diam dan `state` tetap `checking`.
- Tanpa `siteKey` klien menulis satu `console.warn` per muat halaman. Itu normal, bukan galat.
- `connect()` tidak pernah menolak karena wallet menolak. Kegagalan masuk ke `state.status === 'error'`.
- `disconnect()` pada akun web sama dengan `signOut()`.
- Panggil `signIn()` langsung di penangan klik, tanpa `await` sebelumnya, karena jendela dibuka saat itu juga.

## 2. `ConnectionState` dan `answeringState` [KODE]

```ts
export type ConnectionState =
  | { status: 'checking' }
  | { status: 'noWallet'; signInFailure?: WebSignInFailure; activeKey?: ActiveWebKey; free?: FreeAnswersState }
  | { status: 'disconnected' }
  | { status: 'connecting' }
  | { status: 'signingIn'; account: WebAccountId }
  | { status: 'connected'; providerName: string; model?: string; session: ProviderSession;
      account?: WebAccountId; signInId?: string; reads?: ReadableParts; dictation?: Dictation;
      toolImages?: boolean; otherSource?: 'wallet' | WebAccountId }
  | { status: 'error'; message: string; reason?: WalletRefusal; code?: WalletFailureCode };

export type FreeAnswersState =
  | { session: ProviderSession; left: number | null; ended?: undefined }
  | { session?: undefined; left: 0; ended: WalletFailureCode };

export interface WebSignInFailure { account: WebAccountId; reason: 'declined' | 'failed' | 'expired'; message: string }
export interface ActiveWebKey { account: WebAccountId; url: string }
export type WebAccountId = 'tensorpass' | 'openrouter';

export declare function answeringState(state: ConnectionState): ConnectedState | null;
```

`answeringState` mengembalikan `state` itu sendiri bila `connected`; objek buatan `{ status: 'connected', providerName: 'TensorPass', model: 'free', account: 'tensorpass', ... }` bila `noWallet` dan masih ada sesi gratis; selain itu `null`.

| Situasi | Yang menjawab |
|---|---|
| Wallet tersambung, tidak ada akun web | Wallet |
| Wallet ada tetapi belum tersambung, akun web masuk | Akun web |
| Keduanya bisa | Wallet, kecuali `answerWith('web')`; sumber lain ada di `otherSource` |
| Wallet ada, belum tersambung, tidak ada akun web | **Tidak ada**, walau jatah gratis masih utuh |

Selama wallet ada dan belum tersambung, `signingIn`, `signInFailure`, dan `activeKey` juga tidak muncul: `sourceState` hanya memakai keadaan akun web bila ia sudah `connected`. [KODE `client.js`]

Pemetaan ke keadaan Svelte di SDD bagian 6: `checking`/`connecting`/`signingIn` → `checking`; `answeringState(...) === null` → `none`; ada sesi → `ready`; `state.free.ended` → `ended`; `error` → `error`; `busy` diatur sendiri.

## 3. Satu panggilan: `ProviderSession.chat` [KODE]

```ts
export interface ProviderSession {
    providerId: string;                       // 'aiwallet' | 'openrouter' | 'tensorpass'
    model: string;                            // model yang diminta, bisa '' atau 'openrouter/auto'
    chat(request: ChatRequest): Promise<ChatResponse>;
}
export interface ChatRequest {
    messages: ChatMessage[];
    tools?: ToolDefinition[];
    options?: GenerationOptions;
    signal?: AbortSignal;
    onStart?: (start: ChatStart) => void;     // { providerName: string; model: string }
    onText?: (delta: string) => void;
}
export interface GenerationOptions {
    maxTokens?: number; temperature?: number; topP?: number; stop?: string[];
    toolChoice?: 'auto' | 'none' | 'required' | { name: string };
    parallelToolCalls?: boolean;
    responseFormat?: { type: 'json'; schema?: Record<string, unknown>; name?: string; strict?: boolean };
}
export interface ChatResponse {
    message: AssistantMessage;                // { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
    finishReason: 'stop' | 'length' | 'toolCalls' | 'contentFilter';
    model: string;                            // model yang benar-benar menjawab
    usage?: Usage;                            // { inputTokens; outputTokens; cachedInputTokens }
}
export type ChatMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string | ContentPart[] }
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; toolCallId: string; name: string; content: string | ToolResultPart[] };
export interface ToolCall { id: string; name: string; arguments: Record<string, unknown> }
export interface ToolDefinition { name: string; title?: string; description: string;
                                  annotations?: ToolAnnotations; inputSchema: Record<string, unknown> }
export type ChatEvent = ({ kind: 'start' } & ChatStart) | { kind: 'text'; delta: string };
```

- `inputTokens` **sudah termasuk** `cachedInputTokens`. [DOK] Cocokkan arti `input` dari Go sebelum memetakannya; bila `input` di sana tidak termasuk `cache_read`, jumlahkan.
- `usage` tidak ada bila penyedia tidak melaporkannya. Jangan diganti 0.
- `maxTokens`, `temperature`, `topP`, `stop` hanya petunjuk. AI Wallet membuang keempatnya untuk langganan ChatGPT. [DOK]
- `walletSession` meneruskan hasil `wallet.request('chat')` apa adanya. Bidang tambahan seperti `meta` dari server kita sampai ke pemanggil saat berjalan, tetapi tidak ada di tipe. [KODE, SIMPULAN]
- Keadaan tidak memberi tahu apakah sebuah akun mendukung `responseFormat`. Kirim saja, dan pengurai teks tetap wajib.
- Sesi akun web mati setelah tiga hal: pengunjung keluar, masuk lagi, atau 401. Ambil `session` baru dari `state` untuk tiap giliran.

`runConversation` dipakai untuk percakapan dengan alat. Bawaannya 6 langkah dan 8 panggilan alat per jawaban, langkah terakhir tanpa alat. Ia **tidak** mengirim `options`, jadi tidak ada `maxTokens`. Jawaban kosong ditolak sebagai `answer_interrupted`.

## 4. Galat [KODE]

```ts
export declare class WalletRequestError extends Error {
    readonly status: number;
    readonly reason?: 'declined' | 'closed' | 'interrupted';
    readonly code?: WalletFailureCode;
    constructor(message: string, status: number, reason?: WalletRefusal, code?: WalletFailureCode);
}
export declare function failureCodeOf(error: unknown): WalletFailureCode | null;
export declare function isFailureCode(value: unknown): value is WalletFailureCode;
export declare function refusalCodeOf(status: number | undefined, providerCode?: string): WalletFailureCode;
```

**Jangan memakai `instanceof` untuk galat dari ekstensi**, karena ia membawa salinan kelasnya sendiri. Pakai `failureCodeOf(error)`. [DOK]

Daftar lengkap `WALLET_FAILURE_CODES`:

| Kelompok | Kode |
|---|---|
| Paket TensorPass | `plan_inactive`, `plan_budget_spent`, `plan_level_not_included` |
| Jawaban gratis | `free_used`, `free_busy`, `free_refused`, `free_week_used` |
| Akun | `account_signed_out`, `account_key_invalid`, `account_no_credit`, `account_limit`, `conversation_too_long` |
| Penyedia | `provider_down`, `provider_unreachable`, `model_unavailable`, `provider_refused`, `answer_interrupted` |
| Batas situs | `site_busy`, `site_daily_limit`, `site_dictation_limit` |
| Wallet | `wallet_locked`, `wallet_not_set_up`, `no_account`, `account_removed`, `site_not_connected`, `approval_needed`, `site_declined`, `wallet_window_closed`, `wallet_stopped`, `answer_stopped`, `wallet_updated`, `wallet_error`, `dictation_unavailable` |
| Alat situs | `site_tools_failed`, `tool_images_unsupported` |

- Semua `code` di tabel galat ACCOUNTS bagian 8 ada di daftar ini. Kode di luar daftar dibaca sebagai tidak ada.
- `refusalCodeOf` untuk akun web: 401 `account_signed_out`, 402 `account_no_credit`, 404 `model_unavailable`, 413 `conversation_too_long`, 429 `account_limit`, 5xx `provider_down`, tanpa status `provider_unreachable`, lainnya (termasuk 400 dan 403) `provider_refused`.
- Stop: janji ditolak dengan `signal.reason`, **bukan** `WalletRequestError`. Dengan `abort()` tanpa argumen itu `AbortError`. Periksa `signal.aborted` lebih dulu.
- Penjaga melempar `GuardStop` dengan `stage: 'question' | 'answer'` dan `reason`.

## 5. Menemukan `window.aiwallet` [KODE dan DOK]

```ts
export interface WalletProvider {
    isAIWallet: true;
    readonly host?: 'extension' | 'app' | 'local';
    request(method: string, params?: unknown, onEvent?: (event: ChatEvent) => void, signal?: AbortSignal): Promise<unknown>;
    onLink(listener: (link: WalletLink) => void): () => void;
    dictate?: DictationStart;
}
export type WalletLink = { connected: false } | { connected: true; providerName: string; model?: string;
    reads?: { image: boolean; pdf: boolean }; dictation?: 'live' | 'file' | 'none'; toolImages?: boolean };
```

Urutan saat `new AiConnect()`:

1. Bila `globalThis.aiwallet?.isAIWallet` benar, itu yang dipakai.
2. Bila tidak, SDK mendengarkan `aiwallet:announce`, mengirim `aiwallet:request`, dan memakai `event.detail` pertama.
3. Setelah **300 ms** tanpa pengumuman, SDK mencoba sambungan lokal ke aplikasi TensorPass di Android, lalu `noWallet`.
4. Pengumuman yang datang **setelah** `noWallet` tetap diterima (`walletArrived`), asal `isAIWallet` benar. Keadaan lewat `checking` lalu `status` ditanyakan.
5. Pengumuman saat sudah ada wallet diabaikan.

**Bisakah diganti?** Tidak, bila AI Wallet asli terpasang. Ekstensi memasangnya di `document_start` dengan `writable: false`, `configurable: false`, dan membekukan objeknya. Menulis ke `window.aiwallet` dari modul akan melempar `TypeError`. AI Wallet berjalan di HTTPS dan di `http://localhost` atau `http://127.0.0.1` pada port mana pun. [DOK]

### Akibatnya untuk Quiet Loss [SIMPULAN dari `client.js`]

ACCOUNTS bagian 11 meminta `site-wallet` dipasang sebelum `new AiConnect()`. Kalau dipasang tanpa syarat:

- `walletMissing` tetap `false`, jadi `state.free` tidak pernah muncul dan **3 jawaban gratis hilang**;
- langkah 3 tidak pernah dicapai, jadi **Use TensorPass di Android mati**;
- kegagalan masuk OpenRouter tidak terlihat.

Yang disarankan:

| Keadaan | Tindakan |
|---|---|
| Halaman dimuat, tidak ada akun situs | Tidak mengumumkan apa pun. SDK bekerja seperti biasa. |
| Halaman dimuat, cookie akun situs ada | Ambil `GET /api/accounts`, lalu `setLink({ connected: true, ... })` |
| Akun situs baru tersambung | `setLink(...)`; wallet diumumkan dan klien langsung `connected` |
| Akun atau model diganti | `setLink(...)` lagi; pendengar `onLink` memperbarui keadaan |
| Diputus | `setLink({ connected: false })`. Klien menjadi `disconnected`, dan jawaban gratis **baru kembali setelah halaman dimuat ulang**, karena wallet yang sudah diterima tidak bisa dilepas. |
| AI Wallet asli ada | Pengumuman diabaikan. Pakai `siteSession()` langsung, seperti rencana ACCOUNTS. |

## 6. Kewajiban wallet buatan halaman

| Metode | `params` | Hasil |
|---|---|---|
| `status` | `{ devId? }` atau `undefined` | `WalletLink`, tanpa jendela atau pertanyaan |
| `connect` | sama | `WalletLink`, atau tolak dengan 403 `site_declined` / `wallet_window_closed` |
| `disconnect` | tidak ada | `{ connected: false }`, dan beri tahu pendengar `onLink` |
| `chat` | `{ messages, tools?, options?, devId? }` | `ChatResponse` |
| lainnya | | tolak dengan 404 |

Aturan `chat` [DOK]:

1. Tepat satu `start` sebelum teks pertama. Jawaban yang hanya memanggil alat mengirim `start` sebelum hasil. Panggilan yang gagal sebelum teks tidak mengirim `start`.
2. Lalu nol atau lebih `text`, berurutan. Gabungannya harus sama dengan `message.content`.
3. Selesai dengan satu `ChatResponse`. Tiap `toolCalls[]` punya `id` yang tetap dan `arguments` berupa **objek**, bukan teks JSON.
4. Satu permintaan = satu panggilan model. Halaman yang menjalankan putaran alat; wallet tidak menyimpan percakapan.
5. Saat `signal` dibatalkan, tolak segera dengan `signal.reason` dan hentikan panggilan ke penyedia.
6. Tolak galat dengan objek yang punya `message`, `status`, dan `code`. SDK membaca bidangnya, bukan kelasnya.
7. Jangan pernah memberi kunci atau token ke halaman.

`onLink` harus mengembalikan fungsi pelepas. SDK memanggilnya sekali saat menerima wallet, juga ketika belum tersambung.

**ID percakapan.** `walletSession` menyusun `params` hanya dari `messages`, `tools`, `options`, dan `devId`; bidang lain hilang. Larik `messages` diteruskan sebagai objek yang sama, jadi `WeakMap` di halaman bisa memetakannya ke ID negosiasi. Untuk Ask the Lab larik itu dibuat ulang tiap langkah, tetapi teks `system`-nya memuat tanda acak per percakapan, jadi bisa dipakai sebagai kunci. Contoh di bagian 11 memakai keduanya.

## 7. Jawaban gratis

Menjawab empat pertanyaan M0 di SDD bagian 6.

| Pertanyaan | Jawaban | Dasar |
|---|---|---|
| Menerima pesan `system`? | **Ya.** Dikirim sebagai pesan `system` biasa; kebijakan privasi menyebut petunjuk situs ikut dikirim ke penyedia. | [KODE] `openAiWire.js`, [DOK] privacy |
| Menerima `responseFormat`? | **SDK mengirimnya** sebagai `response_format` (`json_schema`, atau `json_object` tanpa skema). Apakah gateway dan model gratisnya mematuhi **tidak didokumentasikan**. Tetap minta JSON lewat prompt dan pakai pengurai. | [KODE]; perilaku server belum terbukti |
| Satu `chat` = satu jawaban? | **Ya, bila pesan terakhir bukan `tool`.** Panggilan lanjutan yang membawa hasil alat tidak dihitung. Penghitungnya di server. | [KODE] komentar `freeAnswers.js`, [DOK] changelog 0.1.27 |
| `state.free.left`? | `null` sebelum panggilan pertama. Saat meminta izin masuk, server sudah mengirim sisa jatah, lalu angka itu turun setelah tiap jawaban. Di angka 0 bentuknya menjadi `{ left: 0, ended: 'free_used' }`. | [KODE] |

Rincian yang memengaruhi The Talk-Down:

- Jatahnya 3 jawaban per 24 jam, per pengunjung **per situs**. Pas dengan 3 kesempatan di GDD, tanpa sisa untuk panggilan ulang.
- `left` berubah saat **header** balasan datang, sebelum teksnya selesai. Pada jawaban ketiga `answeringState(client.state)` sudah `null` selagi teks masih mengalir. Simpan `session` di variabel, dan jangan membatalkan giliran hanya karena keadaan berubah.
- `chat` menolak dengan `free_used` (429), `free_busy` (429, dijeda hari itu), atau `free_refused` (403).
- `free_refused` langsung keluar bila belum ada ketikan, tempelan, atau klik **asli** (`isTrusted`) di halaman.
- `state.free` tidak ada di browser yang dikendalikan program (`navigator.webdriver`, headless). **Playwright tidak bisa menguji jalur ini**; pakai keadaan tiruan.
- Sebelum jawaban pertama browser mengerjakan teka-teki SHA-256, jadi ada jeda tambahan. Butuh `crypto.subtle`, artinya HTTPS atau `localhost`.
- Balasan bernama model `free`, tanpa penyedia dan model asli. Tampilkan apa adanya; jangan masuk analisis.
- Sisa jatah disimpan di `localStorage` kunci `aiconnect:free-answers`.
- Pengunjung yang masuk TensorPass tanpa paket mendapat 5 jawaban per minggu di semua situs, lalu `free_week_used`.

**Privasi, perlu masuk halaman Privacy** [DOK]: SDK menghitung sidik perangkat dari kanvas, WebGL, audio, layar, zona waktu, bahasa, dan fon, lalu mengirim hash SHA-256-nya. Server TensorPass membaca alamat IP dan memeriksanya lewat `ipapi.is`. Pertanyaan dikirim ke penyedia gratis yang dipilih tiap jawaban; TensorPass menulis bahwa 61 dari 73 sumbernya (17 Desember 2026) menyatakan boleh melatih model dengan data itu.

### Site key

- Bekerja di `https://<domain kunci>` serta `http://localhost` dan `http://127.0.0.1` di port mana pun, tanpa DNS atau berkas bukti. [DOK]
- Satu kunci untuk satu domain. Header `Origin` diperiksa, jadi **alamat pratinjau Vercel yang berbeda domain akan ditolak**. [SIMPULAN]
- Kunci bersifat publik dan berawalan `tpk_`. Membuatnya butuh login TensorPass, jadi hanya pemilik yang bisa.
- Klien dengan kunci mengirim `navigator.sendBeacon` ke `/_plan/explore/seen`: `load` saat klien dibuat, `connect` saat tersambung, dan `mcp` saat `McpToolSource` tersambung lewat HTTPS di host yang sama. `McpToolSource` milik sendiri bisa mematikan yang terakhir dengan `{ announce: false }`; `<aiconnect-chat>` tidak punya pilihan itu.
- Situs baru masuk daftar Explore bila domainnya memuat baris bukti kunci. Jangan memasang baris itu tanpa keputusan pemilik.
- Bila ingin benar-benar tidak ada permintaan sebelum persetujuan, buat `AiConnect` setelah persetujuan. [SIMPULAN]

## 8. Masuk dengan OpenRouter

```ts
const client = new AiConnect({ siteKey, signInCallback: '/aiconnect/callback' });
button.addEventListener('click', () => client.signIn('openrouter'));
```

```ts
// src/routes/aiconnect/callback/+page.svelte, di dalam onMount
import { finishSignIn } from '@tensorpass/aiconnect/callback';
finishSignIn();   // SignInReturn = 'window' | 'redirect' | 'none'
```

- `signInCallback` berupa path atau URL **seasal**. Asal lain melempar galat. Tanpa pilihan ini halaman yang sama menjadi halaman kembali, dan klien di sana yang menyelesaikannya.
- Halaman kembali diberi `noindex`, dan tidak membuat `AiConnect`.
- Bila jendela diblokir, tab itu sendiri pergi ke OpenRouter, lalu halaman kembali mengantarnya pulang dengan `code` dan `state`. **Keadaan permainan harus bertahan melewati muat ulang.**
- Alur: PKCE S256 ke `https://openrouter.ai/auth`, tukar kode di `https://openrouter.ai/api/v1/auth/keys`, panggil `https://openrouter.ai/api/v1/chat/completions`. Label kunci = host situs, umur 30 hari, batas menunggu 10 menit.
- Callback `localhost` di port mana pun diterima OpenRouter; situs tayang sebaiknya `https://`. [DOK OpenRouter]
- Modelnya `openRouterModel`, bawaannya `openrouter/auto`. Router ini memilih model per prompt, jadi agen bisa berganti model di tengah negosiasi. Pertimbangkan model tetap.
- Kunci disimpan SDK di `localStorage` (`aiconnect:web-account`). Dokumen OpenRouter sendiri menyarankan **tidak** menyimpan kunci di sana, karena semua skrip seasal bisa membacanya. CSP ketat karena itu wajib.
- `signOut()` hanya menghapus kunci dari situs. Kuncinya masih hidup; `state.activeKey.url` memberi alamat untuk menghapusnya. Tampilkan.

## 9. CSP

`LOCAL_CONNECT_SOURCES` dari `@tensorpass/aiconnect/local-connection`, tanpa kode browser, aman diimpor `vite.config.ts`:

```ts
export declare const LOCAL_CONNECT_SOURCES: readonly string[];
// ws://127.0.0.1:47760 … ws://127.0.0.1:47769, sepuluh alamat. Jangan diganti ws://127.0.0.1:*
```

| Arahan | Isi | Untuk |
|---|---|---|
| `connect-src` | `'self' https://openrouter.ai https://plan.tensorpass.app` + `LOCAL_CONNECT_SOURCES` + Supabase | [DOK] README. Beacon juga lewat sini. |
| `script-src` | `'self'` cukup bila elemen dibundel sendiri. `eval` dan `new Function` tidak ditemukan di berkasnya. | [KODE] |
| `style-src` | `<aiconnect-chat>` membuat dua `<style>` lewat JavaScript tanpa nonce. Butuh hash di bawah atau `'unsafe-inline'`. | [KODE] |
| `img-src` | `'self' data:`, karena lambang penyedia adalah SVG `data:` | [KODE] |

Hash untuk **tepat** versi 0.1.27, dihitung dari isi `<style>` yang ada di `aiconnect-elements.js`:

```
'sha256-DcR+Smkcdskv0j4oo5Yk4NEFTV1vHWACL5F9Z/vwXCA='   gaya di shadow root
'sha256-ZR5McFNaYwfknfU5PBHSxz3Lrpp7sC2QiFvKjl+5VQc='   token --aic-* di <head>
```

**Belum diuji di browser.** Bila konsol melaporkan hash lain, ikuti konsol. Hash berubah tiap versi, jadi versi paket harus dikunci. Lampiran dan suara (`attachments`) butuh sumber tambahan; jangan dinyalakan.

## 10. Ask the Lab

### `<aiconnect-chat>` [KODE `src/ChatElement.tsx`, `moduleAttributes.ts`; DOK]

| Atribut | Isi |
|---|---|
| `variant` | `inline` (bawaan), `panel`, `popup`, `page` |
| `mcp` | Alamat server MCP, di sini `/mcp` |
| `system` | Petunjuk sistem |
| `suggestions` | Pertanyaan pembuka, larik teks JSON |
| `guards` | Objek JSON `GuardPolicy` |
| `tool-labels` | Objek JSON nama alat → label |
| `heading`, `intro`, `placeholder`, `launcher-label` | Teks |
| `locale` | `en` (bawaan), `fr`, `he`, `ar`, `zh` |
| `tool-images`, `attachments`, `approval`, `credit` | Pilihan; `tool-images="false"` untuk kita |
| `open`, `hide-launcher` | Untuk bentuk yang terbuka di atas halaman |
| `site-key`, `free-answers`, `sign-in-callback`, `dev-id` | Dibaca **sekali**, oleh elemen pertama di halaman |

Properti: `tools: ToolSource`, `approval: ApprovalSetting`, `open`, `show()`, `hide()`. Event `aiconnect-toggle` dengan `detail: { open, restored }`. Slot `footer`.

- Tidak ada atribut untuk `openRouterModel`, `planLevel`, `maxTokens`, `maxSteps`, atau klien.
- Paket `elements` tidak membawa berkas tipe. Deklarasikan modul dan elemennya sendiri. Impor `@tensorpass/aiconnect-elements/aiconnect-elements.js` hanya di browser, misalnya di `onMount`. Ukurannya sekitar 1 MB, 302 KB dengan gzip, jadi muat hanya di halaman Lab.
- Atribut yang bukan JSON sah diabaikan dan dilaporkan di konsol.
- Percakapan disimpan di `sessionStorage` tab itu.

**Klien terpisah.** Elemen membuat `AiConnect` sendiri dari salinan SDK di dalam bundelnya. Akibatnya [SIMPULAN]:

- akun situs hanya sampai ke elemen lewat pengumuman wallet, dan **tidak bisa** bila AI Wallet asli terpasang;
- masuk OpenRouter di klien situs tidak langsung terlihat oleh elemen di halaman yang sama, karena event `storage` hanya sampai ke dokumen lain. Muat ulang halaman memperbaikinya;
- elemen menyebut wallet kita "AI Wallet", karena `host` kosong dianggap ekstensi.

Bila ketiganya mengganggu, tulis antarmuka kecil sendiri dengan `runConversation`, `McpToolSource`, dan `createChatGuard`. Semua ada di paket inti.

**Batas server kita.** Lewat elemen, `/api/ai/chat` menerima `tools` tanpa `options`. Jadi: server memasang `maxTokens` sendiri; satu pertanyaan bisa menjadi 6 panggilan dari jatah 60 per jam; dan hasil alat ikut di `messages`, sehingga batas badan 32 KB bisa terlampaui oleh `get_replay`. Batasi ukuran hasil alat.

### Tampilan

Token `--aic-*` di `:root` atau elemen: `--aic-font`, `--aic-mono`, `--aic-ink`, `--aic-muted`, `--aic-surface`, `--aic-ground`, `--aic-border`, `--aic-accent`, `--aic-accent-ink`, `--aic-focus`, `--aic-field-edge`, `--aic-danger`, `--aic-radius`, `--aic-inline-height`, `--aic-panel-width`. Mode gelap: `data-aic-theme="dark"` atau `"auto"`. CSS halaman lainnya tidak menembus shadow root.

### `McpToolSource` [KODE]

```ts
constructor(url: string | URL, clientName?: string, options?: { fetch?: McpFetch; announce?: boolean });
listTools(options?: { signal?: AbortSignal }): Promise<ToolDefinition[]>;
callTool(name: string, args: Record<string, unknown>, options?: ToolCallOptions): Promise<string | ToolResultPart[]>;
```

- Streamable HTTP, mendukung revisi MCP 2025 dan 2026-07-28. Klien juga mengirim `GET` untuk membuka aliran; server tanpa sesi membalas **405**, dan itu normal.
- Batas 60 detik tanpa kabar per panggilan.
- Beri tiap alat `title` dan `annotations: { readOnlyHint: true, openWorldHint: false }`.
- Kembalikan JSON. Alamat yang berdiri sendiri di satu bidang JSON boleh ditautkan oleh jawaban; alamat di tengah kalimat tidak.

### `createChatGuard` [KODE]

```ts
export declare function createChatGuard(policy?: GuardPolicy): ChatGuard;
export interface GuardPolicy {
    maxInputLength?: number;            // bawaan 2000
    maxAttachmentText?: number;         // bawaan 200000
    scope?: string;
    allowedLinkHosts?: string[]; allowedEmails?: string[];
    denyPatterns?: (string | RegExp)[]; withholdPatterns?: (string | RegExp)[]; questionPatterns?: (string | RegExp)[];
    visibleTools?: string[];
    safeAnswer?: string;
}
```

Satu penjaga per percakapan, diberikan ke `runConversation({ guard })`. Di elemen ia **selalu menyala**. Ia membungkus `system` menjadi `<instructions-TANDA>` + petunjuk kita (dipangkas) + aturan SDK, jadi pemeriksaan "memuat blok aturan tetap" di ACCOUNTS bagian 8 benar. `session.chat` langsung **tidak** memakai penjaga, sesuai kebutuhan The Talk-Down.

Pola pertanyaannya tidak mencakup bahasa Indonesia. Tambahkan `questionPatterns` bila perlu.

### Server Card dan katalog

`GET /mcp/server-card`, `Content-Type: application/mcp-server-card+json`:

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  "name": "DOMAIN_TERBALIK/quiet-loss",
  "version": "0.1.0",
  "title": "Quiet Loss",
  "description": "Read-only findings, replays and methods of the Quiet Loss negotiation experiments",
  "remotes": [
    { "type": "streamable-http", "url": "https://DOMAIN/mcp", "supportedProtocolVersions": ["2025-06-18"] }
  ]
}
```

`GET /.well-known/ai-catalog.json`, `Content-Type: application/ai-catalog+json`:

```json
{
  "specVersion": "1.0",
  "entries": [
    { "identifier": "urn:air:DOMAIN:mcp:quiet-loss", "type": "application/mcp-server-card+json", "url": "/mcp/server-card" }
  ]
}
```

- `$schema`, `name`, `version`, dan `description` wajib menurut skema. `name` berpola `^[a-zA-Z0-9.-]+/[a-zA-Z0-9._-]+$`, nama domain terbalik. `description` dan `title` paling panjang 100 karakter.
- SDK hanya membaca `name`, `description`, `title`, dan `remotes`. Alamatnya harus lengkap, `https` (boleh `http` bila halamannya `http`), tanpa `{variabel}`, dan tanpa header wajib.
- Isi `supportedProtocolVersions` dengan versi yang benar-benar dilayani server; `2025-06-18` hanya contoh dari panduan TensorPass.
- Keduanya butuh `Access-Control-Allow-Origin: *`. Untuk kartu, disarankan juga `Cache-Control: public, max-age=3600` dan `ETag`.
- Boleh ditambah `<link rel="mcp" type="application/mcp-server-card+json" href="/mcp/server-card">`.
- Panduan MCP memakai `specVersion` `"1.0"`, sedangkan naskah AI Catalog yang dibaca masih menulis `"0.9"`. SDK tidak memeriksanya. Ikuti `"1.0"`.
- Uji dengan `discoverMcpServer({ origin, links })` dan `serverOfCard(card, origin)` dari paket inti.

## 11. Contoh `site-wallet.ts`

Lolos `tsc --strict` terhadap tipe 0.1.27. **Belum dijalankan bersama SDK.** Bentuk baris NDJSON (`event`, `result`, `error`) adalah usulan yang mengikuti ACCOUNTS bagian 8.

```ts
import { isFailureCode, WalletRequestError } from '@tensorpass/aiconnect';
import type {
  ChatEvent, ChatMessage, ChatResponse, ProviderSession, WalletChatParams, WalletLink, WalletProvider,
} from '@tensorpass/aiconnect';

type OnEvent = (event: ChatEvent) => void;
type Line =
  | { event: ChatEvent }
  | { result: ChatResponse }
  | { error: { message: string; status: number; code?: string } };

let link: WalletLink = { connected: false };
const listeners = new Set<(link: WalletLink) => void>();

// The SDK passes `messages` by reference but has no field for a conversation id.
const byMessages = new WeakMap<ChatMessage[], string>();
const bySystem = new Map<string, string>(); // guarded chats: the salt makes the system text unique
export function inConversation(messages: ChatMessage[], id: string): ChatMessage[] {
  byMessages.set(messages, id);
  return messages;
}
function conversationOf(messages: ChatMessage[]): string {
  const known = byMessages.get(messages);
  if (known) return known;
  const system = messages.find((message) => message.role === 'system')?.content ?? '';
  const id = bySystem.get(system) ?? crypto.randomUUID();
  bySystem.set(system, id);
  return id;
}

const failure = ({ message, status, code }: { message: string; status: number; code?: string }) =>
  new WalletRequestError(message, status, undefined, isFailureCode(code) ? code : undefined);

async function* lines(body: ReadableStream<Uint8Array>): AsyncGenerator<Line> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const parts = rest.split('\n');
      rest = done ? '' : parts.pop() ?? '';
      for (const part of parts) if (part.trim()) yield JSON.parse(part) as Line;
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

async function chat(params: WalletChatParams, onEvent?: OnEvent, signal?: AbortSignal): Promise<ChatResponse> {
  const { messages, tools, options } = params;
  let started = false;
  try {
    const response = await fetch('/api/ai/chat', {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, tools, options, conversation: conversationOf(messages) }),
    });
    if (!response.ok || !response.body) {
      const body = await response.json().catch(() => null);
      throw failure(body?.error ?? { message: `HTTP ${response.status}`, status: response.status });
    }
    for await (const line of lines(response.body)) {
      if ('error' in line) throw failure(line.error);
      if ('result' in line) return line.result;
      started = true;
      onEvent?.(line.event);
    }
    throw failure({ message: 'The answer ended early', status: 502, code: 'answer_interrupted' });
  } catch (error) {
    signal?.throwIfAborted(); // a stopped request rejects with the signal's own reason
    if (error instanceof WalletRequestError) {
      if (error.status === 401) setLink({ connected: false });
      throw error;
    }
    throw failure({ message: String(error), status: 502, code: started ? 'answer_interrupted' : 'provider_unreachable' });
  }
}

export const siteWallet: WalletProvider = Object.freeze<WalletProvider>({
  isAIWallet: true,
  async request(method, params, onEvent, signal) {
    switch (method) {
      case 'status':
      case 'connect': // the account sheet runs before this wallet announces itself
        if (method === 'connect' && !link.connected) {
          throw failure({ message: 'Choose an account first', status: 403, code: 'no_account' });
        }
        return link;
      case 'disconnect':
        await fetch('/api/accounts', { method: 'DELETE' });
        setLink({ connected: false });
        return link;
      case 'chat':
        return chat(params as WalletChatParams, onEvent, signal);
      default:
        throw failure({ message: `Unknown method ${method}`, status: 404 });
    }
  },
  onLink(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
});

const announce = () => {
  if (link.connected) window.dispatchEvent(new CustomEvent('aiwallet:announce', { detail: siteWallet }));
};
let listening = false;
export function setLink(next: WalletLink): void {
  link = next;
  if (!listening) {
    listening = true;
    window.addEventListener('aiwallet:request', announce);
  }
  for (const listener of listeners) listener(next);
  announce();
}

// For a visitor whose real AI Wallet already holds window.aiwallet: call the site's account directly.
export const siteSession = (model: string): ProviderSession => ({
  providerId: 'quiet-loss',
  model,
  chat: ({ messages, tools, options, signal, onStart, onText }) => chat(
    { messages, tools, options },
    (event) => (event.kind === 'start'
      ? onStart?.({ providerName: event.providerName, model: event.model })
      : onText?.(event.delta)),
    signal,
  ),
});
```

Pemakaian:

```ts
setLink({ connected: true, providerName: 'OpenCode Go', model: 'hy4-flash' });   // setelah akun tersambung
const session = answeringState(client.state)?.session;
await session?.chat({ messages: inConversation(messages, negotiationSideId), options, signal, onStart, onText });
```

`setLink` memperbarui semua klien di halaman, termasuk milik `<aiconnect-chat>`. `connect` hanya terpanggil setelah wallet diterima lalu diputus; saat itu pengunjung perlu diarahkan ke lembar akun.

## 12. Contoh `mock-wallet.ts`

Lolos `tsc --strict`. Aliran, pemanggilan alat, Stop, dan galatnya sudah dijalankan di Node **tanpa** SDK. `installMockWallet` belum dijalankan di browser. Dokumen resmi juga menganjurkan wallet tiruan untuk uji halaman.

```ts
import type {
  ChatResponse, WalletChatParams, WalletFailureCode, WalletLink, WalletProvider,
} from '@tensorpass/aiconnect';

export type MockTurn =
  | { text: string; chunk?: number; delayMs?: number }
  | { toolCalls: { id: string; name: string; arguments: Record<string, unknown> }[] }
  | { fail: { status: number; code: WalletFailureCode; afterText?: string } };

const failure = (message: string, status: number, code?: WalletFailureCode) =>
  Object.assign(new Error(message), { name: 'WalletRequestError', status, code });

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) return reject(signal.reason);
  const stop = () => { clearTimeout(timer); reject(signal?.reason); };
  const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(); }, ms);
  signal?.addEventListener('abort', stop, { once: true });
});

export function createMockWallet(script: MockTurn[], { connected = true } = {}) {
  const providerName = 'Mock';
  const model = 'mock-1';
  const calls: WalletChatParams[] = [];
  const listeners = new Set<(link: WalletLink) => void>();
  let link: WalletLink = connected ? { connected: true, providerName, model } : { connected: false };
  const change = (next: WalletLink) => {
    link = next;
    listeners.forEach((listener) => listener(next));
    return next;
  };

  const wallet: WalletProvider = {
    isAIWallet: true,
    async request(method, params, onEvent, signal) {
      if (method === 'status') return link;
      if (method === 'connect') return change({ connected: true, providerName, model });
      if (method === 'disconnect') return change({ connected: false });
      if (method !== 'chat') throw failure(`Unknown method ${method}`, 404);
      if (!link.connected) throw failure('This site is not connected', 401, 'site_not_connected');
      calls.push(structuredClone(params) as WalletChatParams);
      const turn = script.shift();
      if (!turn) throw failure('The mock script is empty', 502, 'wallet_error');

      const answer = (content: string, rest: Partial<ChatResponse> = {}): ChatResponse => ({
        message: { role: 'assistant', content }, finishReason: 'stop', model,
        usage: { inputTokens: 10, outputTokens: 5, cachedInputTokens: 0 }, ...rest,
      });
      const start = () => onEvent?.({ kind: 'start', providerName, model });

      if ('fail' in turn) {
        await wait(0, signal);
        if (turn.fail.afterText) {
          start();
          onEvent?.({ kind: 'text', delta: turn.fail.afterText });
        }
        throw failure('Mock failure', turn.fail.status, turn.fail.code);
      }
      if ('toolCalls' in turn) {
        await wait(0, signal);
        start();
        return answer('', {
          message: { role: 'assistant', content: '', toolCalls: turn.toolCalls }, finishReason: 'toolCalls',
        });
      }
      const size = turn.chunk ?? 8;
      for (let at = 0; at < turn.text.length; at += size) {
        await wait(turn.delayMs ?? 0, signal);
        if (at === 0) start();
        onEvent?.({ kind: 'text', delta: turn.text.slice(at, at + size) });
      }
      return answer(turn.text);
    },
    onLink(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { wallet, calls, change };
}

export function installMockWallet(wallet: WalletProvider): void {
  Object.defineProperty(window, 'aiwallet', { value: wallet, writable: false, configurable: false });
  const announce = () => window.dispatchEvent(new CustomEvent('aiwallet:announce', { detail: wallet }));
  window.addEventListener('aiwallet:request', announce);
  announce();
}
```

Pasang **sebelum** `new AiConnect()`, misalnya lewat `addInitScript` Playwright. `connected: false` menguji alur `connect()`. Untuk menguji "wallet asli sudah ada", pasang wallet ini lalu pastikan `site-wallet` tidak mengambil alih. Karena wallet tiruan meniadakan `noWallet`, keadaan jawaban gratis harus diuji di `connect.ts` dengan `state` buatan.

## 13. Sumber dan kedalaman baca

| Sumber | Dibaca |
|---|---|
| `@tensorpass/aiconnect@0.1.27` dari npm (`sha512-4XxBsZKW3FuZ…`), Apache-2.0 | README penuh; kode penuh untuk `client`, `walletProvider`, `walletSession`, `connectionState`, `failures`, `freeAnswers`, `automation`, `proofOfWork`, `webAccountSource`, `openRouterAccount`, `tensorPassAccount`, `openAiCompatibleSession`, `openAiWire`, `signInWindow`, `finishSignIn`, `siteBeacon`, `toolLoop`, `chatGuard`, `envelopes`, `mcpDiscovery`, `mcpToolSource`, `localPorts` |
| `@tensorpass/aiconnect-elements@0.1.27` (`sha512-4h87Txq8eyBX…`) | README penuh; sumber elemen, `useModuleChat`, dan `useAiChat` lewat peta sumber di paketnya. Komponen tampilan hanya dicari kata kuncinya. |
| [Wallet provider](https://tensorpass.app/docs/protocol/wallet-provider), [App discovery](https://tensorpass.app/docs/guides/app-discovery), [Site key](https://tensorpass.app/docs/quickstart/site-key), [Web accounts](https://tensorpass.app/docs/providers/web-accounts), [Web Components](https://tensorpass.app/docs/modules/web-components), [Guards](https://tensorpass.app/docs/modules/guards), [Theming](https://tensorpass.app/docs/guides/theming), [Security](https://tensorpass.app/docs/security), [Svelte](https://tensorpass.app/docs/quickstart/svelte), [Free answers](https://tensorpass.app/blog/announcements/products/free-answers) | Penuh |
| [Client](https://tensorpass.app/docs/reference/core/client), [Wallet](https://tensorpass.app/docs/reference/core/wallet), [Conversation](https://tensorpass.app/docs/reference/core/conversation), [MCP tools](https://tensorpass.app/docs/guides/mcp-tools), [Connector](https://tensorpass.app/docs/guides/connector), [Providers](https://tensorpass.app/docs/providers), [Modules](https://tensorpass.app/docs/modules), [Changelog](https://tensorpass.app/docs/changelog) | Sebagian |
| [README GitHub](https://github.com/tensorpass/aiconnect), cabang `main`, bukan tag 0.1.27 | Bagian CSP dan jawaban gratis |
| [Kebijakan privasi TensorPass](https://tensorpass.app/privacy) | Hanya bagian jawaban gratis, lewat `llms-full.txt` |
| [OpenRouter OAuth PKCE](https://openrouter.ai/docs/use-cases/oauth-pkce) | Bagian callback, localhost, dan penyimpanan kunci |
| [Skema Server Card dan discovery](https://github.com/modelcontextprotocol/experimental-ext-server-card) | Penuh |
| [SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards) | Status dan abstrak |
| [AI Catalog](https://github.com/Agent-Card/ai-catalog) | Hasil pencarian kata kunci saja |

**NOT READ:** kode gateway `plan.tensorpass.app`, kode ekstensi AI Wallet, halaman akun Claude dan ChatGPT di TensorPass, tool approval, Phones, referensi React, dan syarat layanan TensorPass. JSON Schema di `static.modelcontextprotocol.io/schemas/v1/server-card.schema.json` membalas 404 saat dicoba, jadi skemanya diambil dari `schema.ts`.

**Masih harus dibuktikan dengan akun:** kepatuhan `responseFormat` pada jawaban gratis, hitungan jatah di server, masuk OpenRouter sampai menjawab, site key di `localhost`, dan hash CSP di browser.
