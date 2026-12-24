# Catatan penyedia AI: OpenCode Go, ChatGPT, Gemini, Anthropic

Dibaca 24 Desember 2026, dari halaman publik saja. Tidak ada kunci, login, atau panggilan model. Catatan ini bahan rujukan, bukan keputusan: bila bertentangan, urutan di AGENTS.md tetap berlaku.

Penanda di seluruh dokumen:

- **[dok]** tertulis di dokumentasi resmi.
- **[cek]** dilihat langsung dari endpoint publik tanpa kunci.
- **[kode]** dibaca di kode sumber klien terbuka. Menunjukkan apa yang dilakukan klien itu, bukan janji penyedia.
- **[issue]** laporan pengguna di GitHub. Petunjuk saja, belum dibuktikan.
- **NOT READ** tidak bisa dibaca atau tidak dibuka.

## 0. Yang paling penting

1. **Alamat Go sudah berpindah.** Dokumentasi sekarang memakai `https://opencode.ai/inference/go/...`. `zen/go/v1` masih menjawab, tetapi tidak lagi muncul di halaman Go, dan OpenClaw menandainya *legacy*.
2. **Endpoint jatah: `GET https://opencode.ai/inference/go/v1/usage`.** SDD benar. `zen/go/v1/usage` juga hidup. `inference/go/openai/v1/usage` **404**, jadi jangan menempelkan `/usage` ke alamat dasar chat.
3. **`hy4-flash` berganti isi tanpa berganti ID.** Kartu Hy4.1 flash dan perubahan nama di dokumentasi OpenCode sama-sama bertanggal 24 Desember 2026. ID dan `canonical_id` tetap `hy4-flash`.
4. **Pasangan utama memenuhi syarat ukuran.** Hy4 770B/49B aktif, Hy4.1 flash 220B/12B aktif. Keduanya mendaftarkan penalaran `none`.
5. **Pasangan cadangan DeepSeek bermasalah.** V4 Pro lebih besar, tetapi kartu resmi V4.1 Flash menunjukkan Flash mengungguli Pro di banyak tolok ukur. Setelan penalaran terendah yang terdaftar untuk keduanya adalah `high`.
6. **Login ChatGPT menerbitkan `client_id` per akun** yang harus disimpan dan dipakai lagi. Cookie 12 jam tidak cukup untuk itu.
7. **Untuk Anthropic, pakai API Messages asli.** Lapisan kompatibel OpenAI tidak mendukung cache prompt dan mengabaikan `reasoning_effort`.

## 1. OpenCode Go

### 1.1 Alamat

| Guna | Metode dan alamat | Status |
|---|---|---|
| Chat Completions | `POST https://opencode.ai/inference/go/openai/v1/chat/completions` | [dok], tidak dipanggil |
| Responses | `POST https://opencode.ai/inference/go/openai/v1/responses` | [dok], tidak dipanggil |
| Anthropic Messages | `POST https://opencode.ai/inference/go/anthropic/v1/messages` | [dok], tidak dipanggil |
| Daftar model | `GET https://opencode.ai/inference/go/v1/models` | [cek] 200 tanpa kunci |
| Daftar model, jalur OpenAI | `GET https://opencode.ai/inference/go/openai/v1/models` | [cek] 200 tanpa kunci |
| Daftar model, alamat lama | `GET https://opencode.ai/zen/go/v1/models` | [cek] 200 tanpa kunci |
| **Jatah** | `GET https://opencode.ai/inference/go/v1/usage` | [dok], [cek] 401 tanpa kunci |
| Jatah, alamat lama | `GET https://opencode.ai/zen/go/v1/usage` | [cek] 401 tanpa kunci. Masih dipakai klien OpenCode sendiri [kode] |
| Bukan endpoint | `GET https://opencode.ai/inference/go/openai/v1/usage` | [cek] **404** |

Pembanding: jalur karangan `/v1/xyzusage` di kedua alamat membalas 404, jadi 401 di atas memang menandakan endpoint yang ada.

Setiap model teks bisa dipanggil lewat semua API. Bila model aslinya memakai API lain, Console menerjemahkannya [dok]. Muse Ember 1.1 aslinya `responses`, jadi lewat `/chat/completions` ia melewati penerjemah.

### 1.2 Header

```http
Authorization: Bearer <kunci oc_sk_… atau access_token SSO>
Content-Type: application/json
User-Agent: quiet-loss/0.1.0
x-opencode-session: <ID tetap selama satu percakapan>
```

- Dokumentasi meminta `User-Agent` milik sendiri, bukan nama pustaka HTTP umum.
- Halaman Harnesses menyatakan Go mewajibkan ID sesi. Balasan bila kosong, HTTP 400 [issue 60103, cocok dengan pengecekan di ACCOUNTS bagian 8]:

```json
{"type":"error","error":{"type":"MissingSessionID","message":"Request is missing x-opencode-session and cannot be routed efficiently. Please see https://opencode.ai/docs/go/#where-can-i-use-it"}}
```

- Klien OpenCode mengirim `x-opencode-org-id: <workspace>` saat membaca jatah dengan token SSO [kode]. OpenClaw tidak menyimpan `org_id` dari balasan token. Apakah header itu wajib: **belum diketahui**; coba tanpa header dulu, tambahkan bila mendapat 403.

### 1.3 Permintaan chat

Bentuknya disusun dari dokumentasi dan daftar model. Belum dijalankan.

```bash
curl -N https://opencode.ai/inference/go/openai/v1/chat/completions \
  -H "Authorization: Bearer $OPENCODE_API_KEY" \
  -H "Content-Type: application/json" \
  -H "User-Agent: quiet-loss/0.1.0" \
  -H "x-opencode-session: e1-3f2a9c-seller" \
  -d '{
    "model": "hy4-flash",
    "messages": [
      {"role": "system", "content": "…aturan tetap…"},
      {"role": "user", "content": "…"}
    ],
    "reasoning_effort": "none",
    "max_tokens": 700,
    "stream": true,
    "stream_options": {"include_usage": true}
  }'
```

Aliran mengikuti Chat Completions: potongan `data: {…}` dengan `choices[0].delta.content`, `finish_reason`, lalu satu potongan pemakaian dengan `choices` kosong. Teks penalaran, bila ada, datang di `delta.reasoning_content` (daftar model menyebutnya `compatibility.reasoning_field`).

Potongan pemakaian terakhir. Nilainya contoh; bidang `opencode` dari dokumentasi, `allowance` hanya untuk Go:

```json
{
  "choices": [],
  "usage": {
    "prompt_tokens": 1200,
    "completion_tokens": 300,
    "cost": 0,
    "opencode": {
      "billing_source": "go",
      "list_cost": 0.00412,
      "allowance": 0.00412,
      "tokens": {
        "input": 1200, "output": 300, "reasoning": 120,
        "cache_read": 8000, "cache_write_5m": 0, "cache_write_1h": 0
      }
    }
  }
}
```

| Bidang | Arti [dok] |
|---|---|
| `cost` | US$ yang ditagih ke saldo. **0 untuk Go selama dalam batas**, jadi jangan dipakai sebagai biaya lab |
| `opencode.list_cost` | US$ menurut harga model, termasuk jam sibuk. Ini yang cocok untuk kolom `usd` di JSONL |
| `opencode.allowance` | Berapa yang dihitung ke jatah, dalam US$ dari batas bulanan paket |
| `opencode.billing_source` | `free`, `balance`, `go`, `go-plus`, `byok`. **Lab harus berhenti bila bernilai `balance`**, karena berarti uang sungguhan terpakai |
| `tokens.input` | **Tidak** termasuk baca dan tulis cache |
| `tokens.output` | **Termasuk** `reasoning` |

Dokumentasi hanya menampilkan contoh dengan `billing_source: "balance"`; susunan penuh untuk Go belum dilihat.

### 1.4 Jatah

```bash
curl https://opencode.ai/inference/go/v1/usage -H "Authorization: Bearer <token>"
```

```json
{
  "usage": {
    "rolling": { "status": "ok", "percent": 30, "resetsAt": "2026-11-21T15:00:00.000Z" },
    "weekly":  { "status": "rate-limited", "percent": 100, "resetsAt": "2026-11-23T00:00:00.000Z" },
    "monthly": { "status": "ok", "percent": 50, "resetsAt": "2026-12-01T00:00:00.000Z" }
  }
}
```

- `status`: `ok` atau `rate-limited`. `percent`: bilangan bulat 0–100. `resetsAt`: ISO 8601.
- 401 tanpa kunci sah. 403 bila kunci tidak tercakup Go:

```json
{ "type": "error", "error": { "type": "EntitlementError", "message": "OpenCode Go subscription required." } }
```

- Jendela 5 jam = 20% jatah bulanan dan mulai saat pertama dipakai. Mingguan = 50%, diatur ulang Senin 00.00 UTC (07.00 WIB).
- Akibat untuk lab (hitungan sendiri): `LAB_MAX_MONTHLY_PERCENT` 25 setara separuh batas mingguan dan melebihi satu jendela 5 jam. Jadi `rolling` akan membatasi lebih dulu.
- Jatah bersama untuk semua model, tetapi dihitung relatif terhadap batas tiap model. US$1,50 pada model berbatas US$15 memakai 10%.

### 1.5 Galat dan batas laju

| Status | Badan | Sumber | Sikap |
|---|---|---|---|
| 400 | `MissingSessionID` | [issue], ACCOUNTS | Kesalahan kode kita |
| 401 | `AuthError` | [cek] | Berhenti |
| 403 | `EntitlementError`, atau `permission_error` dengan `metadata.reason` | [dok], [issue 68520] | Berhenti. Tidak punya atau habis langganan |
| 429 | `GoUsageLimitError`, `metadata.limitName` misalnya `"monthly"` | [issue 52374], [kode] | **Jatah habis.** Bukan gangguan sesaat |
| 429 lain | Batas laju penyedia, bisa membawa `Retry-After` | [dok] untuk audio saja | Turunkan kecepatan |

```json
{"error":{"type":"GoUsageLimitError","message":"Go usage limit exceeded"},"metadata":{"limitName":"monthly"}}
```

- Bedakan kedua 429 dari badannya. `Retry-After` pada `GoUsageLimitError` bisa berarti berjam-jam; klien resmi membatasi jeda ulang 15 menit [kode].
- **Batas panggilan bersamaan atau per menit untuk Go: tidak ditemukan di dokumentasi.** Batas dua panggilan di proyek ini adalah kehati-hatian kita sendiri.
- Galat hulu kadang muncul sebagai pesan "Upstream response was not valid JSON" saat streaming [issue 50352, 60868]. Simpan badan mentahnya di log lab.

### 1.6 Daftar model

`GET /inference/go/v1/models` membalas `{ "object": "list", "data": [...] }`. [cek] 42 model: 34 `chat`, 5 `decision`, 3 `embedding`. Potongan nyata:

```json
{
  "id": "hy4-flash", "object": "model", "owned_by": "opencode",
  "name": "Hy4.1 flash", "canonical_id": "tencent/hy4-flash", "type": "chat",
  "open_weights": true, "release_date": "2026-11-30",
  "capabilities": {
    "reasoning": { "supported": true, "effort": ["none", "high"] },
    "structured_output": true, "temperature": true, "top_p": true
  },
  "limit": { "context": 1048576, "input": 983040, "output": 65536 },
  "cost": { "text": { "input": { "price": 0.07, "cache": { "read": 0.003 } }, "output": { "price": 0.281 } } },
  "api": { "chat-completions": { "base_url": "https://opencode.ai/inference/go/openai/v1", "compatibility": { "reasoning_field": "reasoning_content" } } },
  "recommended_api": "chat-completions",
  "go": { "monthly_usage": { "go": 100, "go-plus": 200, "go-teams": 105 }, "training": false, "zdr": true, "limited_regions": false }
}
```

`cost.multipliers` ada pada model DeepSeek: faktor 2 pada hari kerja 01.00–04.00 dan 06.00–10.00 UTC, sama dengan jam WIB di RESEARCH bagian 12.

### 1.7 Penalaran per model

Nama parameternya di Chat Completions adalah `reasoning_effort` [kode klien resmi]. Kolom "Daftar Go" dari [cek].

| ID | Daftar Go `effort` | JSON terstruktur | `temperature` | Batas bulanan Go |
|---|---|---|---|---|
| `hy4` | `none`, `high` | **tidak terdaftar** | ya | US$60 |
| `hy4-flash` | `none`, `high` | ya | ya | US$100 |
| `deepseek-v4-pro` | `high`, `max` | ya | ya | US$15 |
| `deepseek-v4.1-flash` | `low`, `high`, `max` | ya | ya | US$100 |
| `mimo-v2.6-pro` | didukung, **tanpa daftar tingkat** | tidak terdaftar | ya | US$15 |
| `mimo-v2.6-flash` | didukung, **tanpa daftar tingkat** | tidak terdaftar | ya | US$60 |
| `muse-ember-1.1` | `minimal` sampai `max` | ya | ya | US$60 |
| `kimi-k3.2-flash` | `low`, `high`, `max`; bawaan `high` | ya | **tidak** | US$15 |

- **Hy4:** kartu model memakai nilai `no_think` dan `high`, bawaan `high`. Go memakai `none` dan `high`. Kirim `none` ke Go. Bahwa Go menerjemahkannya menjadi `no_think` masuk akal tetapi **belum dibuktikan**; buktikan lewat `tokens.reasoning == 0` di `pnpm ai:smoke`.
- **DeepSeek:** API aslinya mematikan penalaran dengan `{"thinking":{"type":"disabled"}}`, dan saat berpikir mengabaikan `temperature`. Seorang pengguna melaporkan `reasoning_effort: "none"` di Go Chat Completions menghasilkan 0 token penalaran untuk `deepseek-v4.1-flash` [issue 60530, 30 Oktober, sebelum versi 1214]. Untuk `deepseek-v4-pro` tidak ada bukti.
- **MiMo:** API aslinya memakai `{"thinking":{"type":"disabled"}}`, bawaan `enabled`. Apakah Go meneruskannya: **belum diketahui**.
- `hy4` tidak mendaftarkan JSON terstruktur sedangkan `hy4-flash` mendaftarkannya. Ini mendukung aturan AI-DESIGN: di lab JSON diminta **hanya lewat prompt**.

### 1.8 Wilayah dan privasi

- Bawaan ruang kerja: Eropa dan Amerika Serikat, dan endpoint berbayar yang melatih model diblokir. DeepSeek V4.1 Flash 1214, V4 Pro, dan LongCat butuh **Global** di Settings › Privacy, oleh owner atau admin.
- Muse Ember dibatasi kebijakan geografis Meta. Apakah Indonesia termasuk: **NOT READ**.
- Penyimpanan data menurut dokumentasi: Hy4, Hy4.1 flash, MiMo, Kimi K3.2 Flash 0 hari; Muse Ember 30 hari; DeepSeek 0 hari dengan perjanjian yang diperbarui bulanan dan **saat ini berlaku sampai 31 Desember 2026**.
- Ada laporan bahwa tab privasi Console menulis "Not ZDR" untuk Hy4 [issue 70897, 14 Desember]. Daftar model hari ini menulis `zdr: true` untuk keduanya. Jangan menulis janji "tidak disimpan" di situs.

### 1.9 Syarat pemakaian

[Terms of Use](https://opencode.ai/legal/terms-of-service), berlaku 25 November 2026. Yang menyangkut proyek ini, diparafrasekan:

- Hanya untuk keperluan internal sendiri, bukan atas nama atau untuk manfaat pihak ketiga.
- Dilarang menjual ulang atau memberikan layanan, akun, kunci, atau kredit kepada pihak ketiga tanpa izin tertulis.
- Dilarang mengambil data atau Output secara otomatis atau terprogram, dan dilarang menyalin atau menyimpan sebagian besar Content.
- Dilarang memakai Output untuk mengembangkan model AI yang bersaing.
- Pengguna memiliki Output.

Halaman Go menambah: rancangannya untuk agen coding, klien diharapkan mengirim lalu lintas khas agen coding, dan lalu lintas dipantau. Dokumentasi yang sama menyediakan API-nya untuk aplikasi yang memanggil Go langsung.

**Untuk pemilik:** larangan pengambilan Output terprogram dan batas "internal use" bisa dibaca mengenai lab dan rekaman yang diterbitkan. Dokumentasi API menunjukkan pemanggilan terprogram memang disediakan, jadi maksud pasal itu tidak jelas. Ini bukan nasihat hukum; hanya pemilik yang bisa meminta kejelasan ke OpenCode.

## 2. SSO OpenCode (device flow)

**Tidak ada halaman dokumentasi yang menjelaskan protokolnya.** Halaman OpenClaw hanya memberi perintah `openclaw models auth login --provider opencode-go --method oauth` dan menyebut butuh OpenClaw 2026.11.7. Rincian di bawah dari kode OpenClaw dan [Console CLI resmi](https://github.com/anomalyco/opencode-console-cli) [kode]. Tidak ada permintaan yang dikirim dalam pembacaan ini.

### Langkah 1

```http
POST https://opencode.ai/console/auth/device/code
Accept: application/json
Content-Type: application/json

{ "client_id": "quiet-loss", "supports_org_scope": true }
```

```json
{
  "device_code": "…", "user_code": "…",
  "verification_uri": "…", "verification_uri_complete": "…",
  "expires_in": 600, "interval": 5
}
```

Umur 600 dan jeda 5 berasal dari pengecekan di ACCOUNTS bagian 4; nama bidang dari kode klien. Alamat verifikasi bisa relatif. Kedua klien menguraikannya terhadap **`https://opencode.ai/console/`**, bukan akar domain, lalu menolak bila `origin` bukan `https://opencode.ai`. OpenClaw juga menolak alamat yang memuat nama pengguna atau sandi.

```ts
const url = new URL(device.verification_uri_complete ?? device.verification_uri, "https://opencode.ai/console/")
if (url.origin !== "https://opencode.ai" || url.username || url.password) throw new Error("bad_verification_url")
```

### Langkah 2

Tunggu `interval` detik **sebelum** pertanyaan pertama.

```http
POST https://opencode.ai/console/auth/device/token
Content-Type: application/json

{
  "client_id": "quiet-loss",
  "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
  "device_code": "…"
}
```

```json
{ "access_token": "…", "refresh_token": "…", "expires_in": 3600, "org_id": "…" }
```

`expires_in: 3600` di atas hanya contoh; umur sebenarnya tidak diketahui. `org_id` bisa tidak ada.

| `error` | Tindakan |
|---|---|
| `authorization_pending` | Tanya lagi setelah jeda |
| `slow_down` | Tambah jeda 5 detik, tetap untuk seterusnya |
| `access_denied` | Berhenti |
| `expired_token` | Mulai dari awal |

### Memperbarui dan mencabut

```json
{ "client_id": "quiet-loss", "grant_type": "refresh_token", "refresh_token": "…" }
```

- Dikirim ke rute token yang sama. **Token pembaruan hanya berlaku sekali**; dua pembaruan bersamaan akan merusak sesi. 400 `invalid_grant` berarti harus masuk lagi.
- OpenClaw memperbarui 5 menit sebelum habis, atau pada separuh umur bila umurnya pendek. Pakai `min(5 menit, umur / 2)`.
- Pencabutan: `POST https://opencode.ai/console/auth/oauth/revoke` dengan `token`, `token_type_hint: "refresh_token"`, `client_id`. Endpoint ini juga ada di metadata OAuth publik [cek].

[Metadata OAuth](https://opencode.ai/console/.well-known/oauth-authorization-server) [cek] mendaftarkan `authorization_code`, `refresh_token`, dan `token-exchange`, tetapi **tidak** mendaftarkan device flow. Artinya alur ini bekerja untuk klien resmi tetapi tidak diumumkan, jadi bisa berubah tanpa pemberitahuan.

**Dukungan untuk token SSO di Go:** klien OpenCode mengirim `access_token` SSO sebagai `Bearer` ke `/zen/go/v1/usage` [kode]. Itu bukti kuat, bukan pembuktian untuk `client_id` kita.

## 3. Kartu model

Angka dari kartu resmi di Hugging Face. "Aktif" berarti parameter yang dipakai per token.

| Model | Total | Aktif | Lisensi | Kartu |
|---|---|---|---|---|
| Hy4 | 770B, belum termasuk ViT 1,23B dan DFly2 3,3B | 49B | Tencent Hy License | [tencent/Hy4](https://huggingface.co/tencent/Hy4) |
| Hy4 flash | 220B, termasuk 64B Engram | 12B | Tencent Hy License | [tencent/Hy4-flash](https://huggingface.co/tencent/Hy4-flash) |
| Hy4.1 flash | 220B, termasuk 64B Engram | 12B | Tencent Hy License | [tencent/Hy4.1-flash](https://huggingface.co/tencent/Hy4.1-flash) |
| DeepSeek V4 Pro | 1,6T | 49B | MIT | [DeepSeek-V4-Pro](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro) |
| DeepSeek V4.1 Flash | 552B, ditambah Engram 196B | 8B masuk, 16B keluar | MIT | [DeepSeek-V4.1-Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) |
| MiMo V2.6 Pro | 1,02T | 42B | MIT | [MiMo-V2.6-Pro-RL](https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Pro-RL) |
| MiMo V2.6 Flash | 309B | 15B | MIT | [MiMo-V2.6-Flash-RL](https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Flash-RL) |

Go menyajikan DeepSeek V4.1 Flash versi 1214. Kartu 1214 tidak mengulang jumlah parameter; angka di atas dari kartu versi awal yang menjadi dasarnya. Go tidak menyebut titik periksa MiMo mana yang disajikan (`-RL` atau `-MOPD`). Jangan memakai jumlah parameter otomatis dari Hugging Face: bobot terkuantisasi menghitungnya berlipat.

### Apakah yang "kuat" memang lebih besar?

- **Hy4 dan Hy4.1 flash: ya**, sekitar 3,5 kali total dan 4 kali aktif. Tencent menulis bahwa Hy4 punya batas kecerdasan lebih tinggi untuk tugas rumit. Skor WorkIndex: Hy4 51,4, Hy4 flash 42,1. Angka itu untuk Hy4 flash lama; Hy4.1 flash diklaim lebih baik, dan mengungguli Hy4 pada beberapa tugas visual.
- **DeepSeek: lebih besar, tetapi belum tentu lebih kuat.** V4 Pro terbit April 2026. Di kartu V4.1 Flash versi awal, Flash mengungguli Pro misalnya di DeepSWE (74,2 dibanding 62,7) dan Terminal-Bench 4.0 (31,2 dibanding 12,4); Pro unggul di GPQA dan HLE tanpa alat. Versi 1214 lebih baru lagi. Syarat RESEARCH hanya soal ukuran, jadi pasangan ini lolos di atas kertas, tetapi menyebutnya "kuat dan lemah" sulit dipertahankan.
- **MiMo: ya**, sekitar 3 kali, generasi yang sama dan resep pelatihan yang sama. Sebagai cadangan, pasangan ini lebih bersih daripada DeepSeek. Masalahnya hanya cara mematikan penalaran lewat Go.

### Pergantian versi di balik ID

- Komit pertama repo `tencent/Hy4.1-flash` bertanggal 24 Desember 2026. Pada hari yang sama OpenCode mengganti nama tampilan "Hy4 flash" menjadi "Hy4.1 flash" dengan catatan ID tidak berubah ([PR 75783](https://github.com/anomalyco/opencode/pull/75783)).
- `canonical_id` tetap `tencent/hy4-flash` dan `release_date` tetap 30 November, jadi **mencatat `canonical_id` tidak cukup untuk mendeteksi pergantian**. Catat juga `name`, `release_date`, `last_updated`, dan sidik jari seluruh baris model pada tiap lari.
- Kartu Hy4.1 flash menyebut Hy4 juga menerima pembaruan. Kapan itu masuk ke Go: tidak diketahui.
- Akibat: uji coba dan eksperimen utama sebaiknya dijalankan berdekatan, dan sidik jari model diperiksa di awal dan akhir.
- **Berbobot terbuka bukan berarti open source.** Tencent Hy License turunan Apache 2.0 dengan syarat komersial tambahan untuk penyedia model besar. Baru bagian awal lisensinya yang dibaca.

## 4. Masuk dengan ChatGPT

Sumber: [Sign in with ChatGPT](https://developers.openai.com/siwc/token-sharing-open-source), semua subhalaman lokal dibaca penuh kecuali Self-hosted VMs dan Codex app-server.

Endpoint, dari [dokumen discovery](https://auth.openai.com/.well-known/openid-configuration) [cek]:

| Guna | Alamat |
|---|---|
| Penerbit | `https://auth.openai.com` |
| Otorisasi | `https://auth.openai.com/api/accounts/authorize` |
| Token | `https://auth.openai.com/api/accounts/oauth/token` |
| Cabut | `https://auth.openai.com/api/accounts/oauth/revoke` |
| JWKS | `https://auth.openai.com/.well-known/jwks.json` (RS256) |

### 4.1 Daftar dan masuk pertama kali

Tidak ada panggilan pendaftaran terpisah. `dynamic_agent_client` adalah pintu masuk: pengguna menyetujui di browser, lalu `client_id` yang diterbitkan datang **di alamat kembali**.

```
GET https://auth.openai.com/api/accounts/authorize
  ?client_id=dynamic_agent_client
  &agent_name_hint=Quiet%20Loss
  &ext_agent_host_id=urn%3Auuid%3A<uuid-v4-tetap>
  &response_type=code
  &redirect_uri=http%3A%2F%2F127.0.0.1%3A5173%2Fapi%2Faccounts%2Fchatgpt%2Fcallback
  &scope=openid%20profile%20email%20offline_access%20resource.invoke%20chatgpt.tokens.use.direct
  &resource=https%3A%2F%2Fapi.openai.com%2Fv1
  &state=<acak>
  &nonce=<acak>
  &code_challenge_method=S256
  &code_challenge=<base64url(sha256(verifier)) tanpa padding>
```

- `redirect_uri` harus HTTP di `127.0.0.1`, **bukan `localhost`**. Untuk login berikutnya hanya port yang boleh berubah; skema, host, dan jalur harus sama. Jadi jalur `/api/accounts/chatgpt/callback` tidak boleh diganti setelah rilis.
- `ext_agent_host_id` wajib, dibuat sekali per pemasangan, tidak memuat data pengguna. Format lain yang diterima: `urn:ietf:params:oauth:jwk-thumbprint:…` (disarankan) dan `did:key:…`.

Balasan ke alamat kembali:

```
/api/accounts/chatgpt/callback
  ?code=<AUTHORIZATION_CODE>
  &scope=chatgpt.tokens.use.direct+email+offline_access+openid+profile+resource.invoke
  &state=<ORIGINAL_STATE>
  &client_id=<ISSUED_CLIENT_ID>
```

1. Cocokkan `state`. Bila ada `error=access_denied`, berhenti tanpa menukar kode.
2. Simpan `client_id` yang diterbitkan, biasanya berawalan `oaiapp_`. Bila pada pendaftaran baru tidak ada, anggap gagal.
3. **Jangan** menyimpan atau menukar kode dengan `dynamic_agent_client`.

### 4.2 Menukar kode

```bash
curl https://auth.openai.com/api/accounts/oauth/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "grant_type=authorization_code" \
  --data-urlencode "client_id=$ISSUED_CLIENT_ID" \
  --data-urlencode "code=$CODE" \
  --data-urlencode "code_verifier=$VERIFIER" \
  --data-urlencode "redirect_uri=http://127.0.0.1:5173/api/accounts/chatgpt/callback" \
  --data-urlencode "resource=https://api.openai.com/v1"
```

```json
{
  "access_token": "…", "refresh_token": "…", "id_token": "…",
  "token_type": "Bearer", "expires_in": 3600,
  "scope": "chatgpt.tokens.use.direct email offline_access openid profile resource.invoke",
  "earliest_refresh_at": "…"
}
```

Bidangnya dari Token reference. Tipe `earliest_refresh_at` tidak dijelaskan. Tidak ada rahasia klien.

Periksa tanda tangan `id_token` lewat JWKS, `iss`, `aud` = `client_id` yang diterbitkan, `exp`, dan `nonce`. Lalu pastikan `scope` memuat `chatgpt.tokens.use.direct`.

### 4.3 Masuk lagi, memperbarui, mencabut

- **Masuk lagi:** alamat sama dengan `client_id` yang diterbitkan, `ext_agent_host_id` yang sama, `state`/`nonce`/PKCE baru, **tanpa** `agent_name_hint`. Boleh menambah `id_token_hint` dan `login_hint`. Alamat kembali bisa tidak memuat `client_id`; bila memuat yang berbeda, tolak.
- **Memperbarui:** formulir berisi `grant_type=refresh_token`, `client_id` yang diterbitkan, `refresh_token`, `resource=https://api.openai.com/v1`. Jangan kirim `scope`. Token pembaruan berganti tiap kali.
- **Umur:** token akses 1 jam, token pembaruan 30 hari dan diperpanjang tiap pembaruan.
- **Mencabut:** formulir `token=<REFRESH_TOKEN>`, `token_type_hint=refresh_token`, `client_id`. Sukses berupa 200 kosong.
- Galat pembaruan yang berarti harus masuk lagi: `invalid_grant`, `invalid_refresh_token`, `token_expired`, `refresh_token_expired`, `refresh_token_invalidated`, `refresh_token_reused`.

### 4.4 Model dan jawaban

`GET https://api.openai.com/v1/models` dengan token ini membalas `{ "models": [{ "slug", "display_name", "visibility", … }] }`. **Bentuknya berbeda** dari akun API key, yang membalas `data[].id`.

```bash
curl -N https://api.openai.com/v1/responses \
  -H "Authorization: Bearer $ACCESS_TOKEN" -H "Content-Type: application/json" \
  -d '{
    "model": "<slug>",
    "instructions": "…aturan tetap…",
    "input": [{"role": "user", "content": "…"}],
    "store": false,
    "stream": true
  }'
```

| Peristiwa | Guna |
|---|---|
| `response.created`, `response.in_progress` | Mulai |
| `response.output_text.delta` | Potongan teks di `delta` |
| `response.output_text.done` | Satu bagian teks selesai. **Bukan** tanda sukses |
| `response.refusal.delta`, `response.refusal.done` | Penolakan model |
| `response.completed` | Satu-satunya tanda sukses. Pemakaian di `response.usage` |
| `response.incomplete`, `response.failed`, `error` | Gagal. Sebab di `response.error.code` untuk `failed` |

```json
{ "input_tokens": 75, "input_tokens_details": { "cached_tokens": 0, "cache_write_tokens": 0 },
  "output_tokens": 1186, "output_tokens_details": { "reasoning_tokens": 1024 }, "total_tokens": 1261 }
```

- Bidang yang harus dihilangkan antara lain `max_output_tokens`, `temperature`, `top_p`, `metadata`, `user`, `truncation`, `conversation`, dan `previous_response_id`. Pesan `role: "system"` ditolak; pakai `instructions` atau `developer`.
- `reasoning.effort` tidak ada di daftar larangan. Nilai yang diterima bergantung model; GPT-6.2 menolak `none`.
- Batas pemakaian bisa datang **setelah** aliran dimulai, lewat `response.failed`.

| Kode | HTTP | Sikap |
|---|---|---|
| `subscription_sharing_usage_limit_exceeded` | 429 | Tampilkan tautan `https://chatgpt.com/settings/usage` |
| `subscription_sharing_user_not_eligible` | 403 | Jangan ulangi, jangan putar OAuth |
| `subscription_sharing_usage_unavailable`, `subscription_sharing_user_unavailable` | 503 | Coba lagi dengan jeda |
| `subscription_sharing_unsupported_capability` | 400 | Baca `error.param`, buang bidangnya |
| `subscription_sharing_invalid_user` | 401 | Masuk lagi bila pembaruan juga gagal |

Sebelum aliran terbuka, badan galat bisa berbentuk `{"detail":"…"}` tanpa objek `error`.

### 4.5 Mode tayang

[Halaman situs](https://developers.openai.com/siwc/website) hanya menjelaskan **login identitas**: cakupan `openid profile email`, klien yang diterbitkan OpenAI, dan jenis publik atau rahasia (`client_secret_basic`). Halaman itu menyatakan alur itu tidak memberi token akses atau pembaruan. Pemakaian paket ChatGPT dari aplikasi yang dihosting harus lewat [formulir minat](https://openai.com/form/sign-in-with-chatgpt-interest/). **Tidak ada dokumentasi publik untuk pemakaian paket pada situs yang dihosting**, jadi cakupan dan alurnya baru diketahui setelah disetujui.

### 4.6 Syarat

[Sign in with ChatGPT Terms](https://openai.com/policies/sign-in-with-chatgpt-terms/), berlaku 4 November 2026, dibaca penuh. Diparafrasekan:

- Penyimpanan token yang menetap harus lokal dan dikendalikan pengguna, bukan di lingkungan jauh atau terkelola.
- Permintaan harus berasal dari perangkat pengguna atau server yang hanya dikendalikan pengguna itu.
- Hanya untuk aplikasi yang disambungkan. Tidak boleh menjadi akses API umum.
- Pemakaian paket harus gratis bagi pengguna di aplikasi kita.
- Wajib ada pemberitahuan privasi sebelum data diproses.
- Panduan tampilan meminta pemberitahuan sekali setelah login pertama, label "Using ChatGPT plan", dan tautan "Manage usage".

## 5. OpenAI dengan API key

- `GET https://api.openai.com/v1/models` membalas `{ "object": "list", "data": [{ "id", "created", "object", "owned_by" }] }`. Daftarnya memuat semua jenis model, jadi perlu disaring.
- Chat bisa lewat `/v1/chat/completions` atau `/v1/responses`. Satu adaptor Responses melayani API key dan SSO, dengan beda: `max_output_tokens` boleh untuk API key dan dilarang untuk SSO.
- Chat Completions streaming: `stream_options: {"include_usage": true}`, pemakaian di potongan terakhir dengan `choices: []`, rincian di `prompt_tokens_details.cached_tokens`, `prompt_tokens_details.cache_write_tokens`, dan `completion_tokens_details.reasoning_tokens`.
- Cache otomatis mulai **1.024 token** untuk GPT-5.6 ke atas. Prompt awal kita (sekitar 700) tidak masuk; giliran akhir mungkin masuk.

## 6. Gemini lewat lapisan OpenAI

Sumber: [OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai), dibaca pada bagian chat, thinking, streaming, dan daftar model. Google menandainya beta.

```bash
curl -N https://generativelanguage.googleapis.com/v1beta/openai/chat/completions \
  -H "Authorization: Bearer $GEMINI_API_KEY" -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-helium",
    "reasoning_effort": "minimal",
    "messages": [{"role":"system","content":"…"},{"role":"user","content":"…"}],
    "stream": true,
    "stream_options": {"include_usage": true}
  }'

curl https://generativelanguage.googleapis.com/v1beta/openai/models \
  -H "Authorization: Bearer $GEMINI_API_KEY"
```

- `minimal` di Gemini 4 hanya untuk `gemini-helium`; model Gemini 4 lain mulai dari `low`. `none` hanya untuk seri 2.5. Penalaran seri 3 dan 4 tidak bisa dimatikan.
- `stream_options.include_usage` muncul di contoh halaman itu. Rincian token cache dan penalaran pada balasannya **tidak ditemukan**; isi `null` sampai terlihat sungguhan.
- Contoh nyata isi `data[]` daftar model tidak ditampilkan. Siapkan pengurai untuk `id` berawalan `models/`.

## 7. Anthropic dengan API key

### 7.1 Asli atau kompatibel?

| Hal | Asli `/v1/messages` | Kompatibel `/v1/chat/completions` |
|---|---|---|
| Status menurut Anthropic | Utama | Untuk menguji dan membandingkan, bukan untuk jangka panjang |
| Cache prompt | Ya, `cache_control` | **Tidak didukung** |
| `reasoning_effort` | `output_config.effort` | **Diabaikan** |
| Rincian token cache | Ada | Selalu kosong |
| JSON | `output_config.format` | Hanya `json_schema` dengan `strict: true`. `json_object` membalas 400 |
| Pesan `system` | Bidang `system` | Digabung ke depan |

**Saran: pakai yang asli.** ACCOUNTS bagian 9 butuh `cache_control`, dan hanya API asli yang punya.

### 7.2 Permintaan dan aliran

```bash
curl -N https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2026-10-21" \
  -H "content-type: application/json" \
  -d '{
    "model": "claude-haiku-5-5",
    "max_tokens": 700,
    "system": "…aturan tetap…",
    "thinking": {"type": "disabled"},
    "cache_control": {"type": "ephemeral"},
    "messages": [{"role": "user", "content": "…"}],
    "stream": true
  }'
```

```sse
event: message_start
data: {"type":"message_start","message":{"id":"msg_…","model":"claude-haiku-5-5","content":[],"stop_reason":null,"usage":{"input_tokens":25,"cache_creation_input_tokens":0,"cache_read_input_tokens":0,"output_tokens":1}}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hello"}}

event: message_delta
data: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":15}}

event: message_stop
data: {"type":"message_stop"}
```

- Token masuk dan cache dari `message_start`; token keluar dari `message_delta` dan nilainya **kumulatif**, jadi ambil yang terakhir, jangan dijumlahkan. Tidak ada `[DONE]`.
- Rincian tulis cache: `usage.cache_creation.ephemeral_5m_input_tokens` dan `ephemeral_1h_input_tokens`. `input_tokens` tidak termasuk cache.
- Peristiwa `ping`, `error`, dan jenis baru bisa muncul kapan saja. Abaikan yang tidak dikenal.
- **`anthropic-version: 2026-10-21` menghapus `temperature`, `top_p`, dan `top_k`**; mengirimnya membalas 400. Versi `2023-06-01` masih ada.
- `thinking: disabled` diterima Haiku 5.5, Sonnet 5, Opus 5, dan seri 4.x. Opus 5.5/5.6, Sonnet 5.5/5.6, dan Fable membalas 400. Baca `capabilities.thinking.types.disabled.supported` di daftar model; bila `false`, hilangkan bidang `thinking`, kirim `output_config: {"effort":"low"}`, dan naikkan `max_tokens` karena penalaran ikut memakainya.
- Batas bawah cache: 512 token untuk Haiku 5.5, Sonnet 5.5/5.6, dan Opus 5 ke atas; 1.024 untuk Sonnet 5; 4.096 untuk Haiku 4.5. Di bawah itu permintaan jalan tanpa galat dan kedua angka cache 0.

### 7.3 Daftar model

`GET https://api.anthropic.com/v1/models?limit=1000` dengan header yang sama.

```json
{ "data": [{ "type": "model", "id": "claude-opus-5-5", "display_name": "Claude Opus 5.5",
    "lifecycle": "active", "max_input_tokens": 0, "max_tokens": 0,
    "capabilities": { "thinking": { "supported": true, "types": { "disabled": { "supported": true } } } } }],
  "first_id": "…", "has_more": true, "last_id": "…" }
```

Contoh di dokumentasi ini hanya menunjukkan bentuk: nilainya isian (misalnya 0, dan `disabled` bernilai `true` untuk Opus 5.5, berlawanan dengan tabel thinking). Bawaan 20 model per halaman.

Galat: badan `{"type":"error","error":{"type":"…","message":"…"},"request_id":"…"}`. 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 429 `rate_limit_error`, 529 `overloaded_error`. **529 belum ada di tabel galat ACCOUNTS**; perlakukan seperti `provider_down`.

## 8. Menyeragamkan pemakaian token

| Bidang kita | Go | OpenAI Responses | OpenAI Chat | Anthropic asli |
|---|---|---|---|---|
| `input` tanpa cache | `opencode.tokens.input` | `input_tokens − cached − cache_write` ¹ | `prompt_tokens − cached − cache_write` ¹ | `input_tokens` |
| `output` | `opencode.tokens.output` | `output_tokens` | `completion_tokens` | `output_tokens` |
| `reasoning` | `opencode.tokens.reasoning` | `output_tokens_details.reasoning_tokens` | `completion_tokens_details.reasoning_tokens` | `output_tokens_details.thinking_tokens` ² |
| `cache_read` | `opencode.tokens.cache_read` | `input_tokens_details.cached_tokens` | `prompt_tokens_details.cached_tokens` | `cache_read_input_tokens` |
| `cache_write_5m` | `opencode.tokens.cache_write_5m` | `null` | `null` | `cache_creation.ephemeral_5m_input_tokens` |
| `cache_write_1h` | `opencode.tokens.cache_write_1h` | `null` | `null` | `cache_creation.ephemeral_1h_input_tokens` |

¹ Asumsi bahwa total mencakup keduanya; belum dicek dengan balasan sungguhan. ² Bisa `null`; hanya bidangnya di referensi API yang dilihat.

OpenAI punya `cache_write_tokens` dengan umur 30 menit, yang tidak cocok dengan kolom 5 menit atau 1 jam. Simpan terpisah, jangan dipaksa masuk.

## 9. Yang harus dibuktikan `pnpm ai:smoke`

1. `reasoning_effort: "none"` pada `hy4` dan `hy4-flash` menghasilkan `tokens.reasoning` 0.
2. Bentuk nyata `usage.opencode` dan `billing_source` pada panggilan Go.
3. Muse Ember berjalan lewat `/chat/completions`, dan `minimal` diteruskan.
4. `cache_read` pada giliran 2–4. Hy4.1 flash bertanda `cache.implicit: true`; batas minimumnya tidak ditemukan. DeepSeek menyimpan awalan di akhir tiap permintaan, jadi riwayat yang hanya bertambah cocok.
5. Nama model yang dikembalikan di potongan jawaban.
6. Bila cadangan dipakai: cara mematikan penalaran pada `deepseek-v4-pro` dan kedua MiMo.

## 10. Kedalaman bacaan

| Sumber | Dibaca |
|---|---|
| [Go](https://opencode.ai/docs/console/go/), [Harnesses](https://opencode.ai/docs/console/harnesses/), [Inference API](https://opencode.ai/docs/console/api/inference/), [API Overview](https://opencode.ai/docs/console/api/) | Penuh |
| [Model list API](https://opencode.ai/docs/console/api/models/) | Sebagian besar |
| [OpenClaw di Console](https://opencode.ai/docs/console/harnesses/openclaw/) | Hampir penuh |
| [Console Models](https://opencode.ai/docs/console/models/) | Cuplikan |
| [Terms OpenCode](https://opencode.ai/legal/terms-of-service) | Bagian pemakaian, larangan, dan kepemilikan |
| Kode OpenClaw `extensions/opencode-go/console-oauth.ts` | Penuh |
| Kode Console CLI `src/console-client.ts`, OpenCode `usage-limits.ts`, `variant.ts` | Bagian yang relevan |
| Issue GitHub yang dikutip | Isi awal, tanpa komentar |
| Kartu Hy4, Hy4 flash, Hy4.1 flash, DeepSeek, MiMo | Ringkasan, tabel ukuran, dan bagian penalaran. Laporan teknis NOT READ |
| [DeepSeek thinking](https://api-docs.deepseek.com/guides/thinking_mode), [cache](https://api-docs.deepseek.com/guides/kv_cache); [MiMo deep thinking](https://mimo.mi.com/docs/en-US/quick-start/usage-guide/text-generation/deep-thinking) | Sebagian besar |
| SIWC: Overview, Sign-in, Accounts and sessions, Errors, Models and inference, Token reference, Preview limitations, Request a client ID, UI/UX, Terms | Penuh |
| SIWC: On your website | Teks penuh, contoh kode tidak |
| OpenAI: streaming, reasoning, prompt caching, referensi API | Cuplikan |
| Gemini OpenAI compatibility | Bagian chat, thinking, streaming, model |
| Anthropic: [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [OpenAI SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk), [versi API](https://platform.claude.com/docs/en/api/versioning), [daftar model](https://platform.claude.com/docs/en/api/models/list) | Penuh |
| Anthropic: [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration), [errors](https://platform.claude.com/docs/en/api/errors) | Cuplikan |

**NOT READ:** kebijakan geografis Meta; SIWC Self-hosted VMs dan Codex app-server; kebijakan privasi OpenCode; isi penuh Tencent Hy License; laporan teknis model; referensi MiMo selain bidang penalaran dan pemakaian; apa pun yang butuh kunci atau login.
