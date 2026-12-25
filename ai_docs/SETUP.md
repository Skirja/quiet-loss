# SETUP: instalasi, lingkungan, dan penerbitan

Semua perintah ditulis untuk **PowerShell di Windows** dan dijalankan dari akar repo, kecuali disebut lain. Perintah bertanda ✔ sudah dicoba di komputer ini pada 24 Desember 2026.

**Aturan:** proyek dan pustaka selalu dibuat lewat CLI resmi. Jangan menulis `package.json` atau konfigurasi awal dengan tangan bila ada perintahnya.

## 1. Versi

| Alat | Versi terbaru saat dicek | Catatan |
|---|---|---|
| Node | 26.12.1 terpasang | Vercel mendukung 22, 24, dan 26 |
| pnpm | 12.15.0 terpasang | |
| Svelte CLI `sv` | 1.12.1 | |
| `@sveltejs/kit` | 3.7.0 | SvelteKit **3**, lihat bagian 7 |
| `svelte` | 5.63.0 | |
| `@sveltejs/adapter-vercel` | 7.0.5 | |
| `@tensorpass/aiconnect`, `-elements` | 0.1.27 | Kunci tepat; proyek ini sering berubah |
| `@modelcontextprotocol/sdk` | 1.32.3 | |
| `vitest`, `@playwright/test`, `fast-check` | 5.1.2, 1.66.1, 5.0.1 | |
| `valibot` | 1.6.0 | Validasi semua masukan luar |

TypeScript mengikuti versi yang dipasang `sv` (6.x). Jangan menaikkannya ke 7 tanpa alasan.

## 2. Membuat proyek

```powershell
git init -b main
```

```powershell
pnpm dlx sv@1.12.1 create apps/web --template minimal --types ts --add eslint prettier vitest="usages:unit" playwright="demo:no" sveltekit-adapter="adapter:vercel" --package-manager pnpm --no-install --no-dir-check
```

✔ Perintah ini berjalan tanpa pertanyaan. Tanpa `demo:no`, ia berhenti karena menunggu jawaban di terminal.

Setelah itu:

1. Pindahkan `apps/web/pnpm-workspace.yaml` ke akar, tambahkan `packages: ["apps/*", "packages/*"]`, dan pertahankan isi lainnya.
2. Buat `package.json` akar dengan `pnpm init`, lalu `private: true`, `type: "module"`, dan skrip di bagian 5.
3. Buat `packages/engine`, `packages/lab`, `packages/ai` dengan `pnpm init` di foldernya masing-masing.
4. Hapus contoh `src/lib/vitest-examples` dan `src/routes/page.svelte.e2e.ts`.

```powershell
pnpm --filter web add @tensorpass/aiconnect@0.1.27 @tensorpass/aiconnect-elements@0.1.27 @modelcontextprotocol/sdk valibot zod
```

```powershell
pnpm install
```

```powershell
pnpm --filter web exec playwright install chromium
```

## 3. Menjalankan

```powershell
pnpm setup:env
```

```powershell
pnpm dev
```

Yang pertama cukup sekali: ia menulis `apps/web/.env.local` dengan rahasia acak, dan mempertahankannya bila dijalankan lagi. Tidak ada layanan lain yang harus menyala.

## 4. Variabel lingkungan

| Berkas | Isi | Siapa menulis | Boleh dibaca agen |
|---|---|---|---|
| `apps/web/.env.local` | Rahasia acak untuk komputer ini | `pnpm setup:env` | Ya |
| `.env.keys` | Kunci milik pemilik | **Pemilik** | **Tidak** |
| `.env.keys.example` | Nama variabel tanpa nilai | Agen | Ya |

Keduanya masuk `.gitignore` sebelum commit pertama.

**`apps/web/.env.local`**:

| Nama | Publik | Isi |
|---|---|---|
| `ACCOUNT_COOKIE_SECRET` | Tidak | 32 byte acak, untuk mengenkripsi cookie akun. Menggantinya memutus semua akun. |
| `PUBLIC_SOURCE_URL` | Ya | Alamat repo, diawali `https://`. Kosong berarti tautannya tidak tampil. |
| `CHATGPT_HOSTED_APPROVED` | Tidak | `false` sampai pemilik mendapat persetujuan OpenAI |
| `OPENAI_SIWC_CLIENT_ID`, `OPENAI_SIWC_CLIENT_SECRET` | Tidak | Kosong sampai disetujui. Dipakai SSO ChatGPT di web tayang. |
| `PUBLIC_TENSORPASS_SITE_KEY` | Ya | Boleh kosong |

**`.env.keys`**:

| Nama | Untuk |
|---|---|
| `OPENCODE_GO_API_KEY` | Lab dan `pnpm ai:smoke` |
| `OPENAI_COMPATIBLE_BASE_URL`, `OPENAI_COMPATIBLE_API_KEY` | Cadangan, boleh kosong |

`pnpm run doctor` memeriksa apakah tiap kunci **ada**, tanpa mencetak nilainya.

## 5. Skrip akar

| Perintah | Isi |
|---|---|
| `pnpm run doctor` | Versi alat, dan ada tidaknya kunci |
| `pnpm setup:env` | Menulis `apps/web/.env.local` |
| `pnpm dev` | Situs di `http://127.0.0.1:5173`. Pakai alamat ini, bukan `localhost`, karena SSO ChatGPT mewajibkannya. |
| `pnpm ai:smoke` | Percakapan singkat dengan empat model murah lewat web lokal, beserta angka cache |
| `pnpm ai:ask-lab` | 20 pertanyaan ke Ask the Lab dengan model asli (A8). Sekitar 60 panggilan kecil, tidak termasuk `verify`. |
| `pnpm ai:play` | Satu permainan The Talk-Down dan The Market di browser dengan model asli. Tidak termasuk `verify`. |
| `pnpm lab …` | Eksperimen, lihat SDD bagian 5 |
| `pnpm check` | Tipe, lint, unit, uji sifat, pemindai rahasia, larangan `FIXTURE` |
| `pnpm e2e` | Playwright dan axe terhadap hasil build |
| `pnpm verify` | Semua di atas ditambah build produksi, lalu satu tabel ringkasan PASS, FAIL, atau SKIPPED beserta alasannya |

`pnpm verify` membuktikan keadaan repo. Ia keluar dengan kode 0 hanya bila tidak ada FAIL, dan selalu mencetak yang SKIPPED.

## 6. Penerbitan

Semuanya ada di [DEPLOY.md](DEPLOY.md). Yang mudah terlupa:

- Wilayah fungsi diatur `regions: ['sin1']` (Singapura) di adaptor.
- Periksa syarat paket Hobby Vercel sebelum memakainya untuk hal komersial.

## 7. SvelteKit 3 berbeda dari versi 2

Banyak contoh di internet memakai versi 2. Yang benar di sini:

| Versi 2 | Versi 3 |
|---|---|
| `svelte.config.js` | Opsi di `sveltekit({ … })` dalam `vite.config.ts`, termasuk `adapter` dan `csp` |
| `$lib/…` | `#lib/….js`, lewat `imports` di `package.json`, dengan ekstensi |
| `$env/static/private`, `$env/dynamic/public` | `$app/env/private` dan `$app/env/public`, didaftarkan di `src/env.ts` dengan `defineEnvVars` |
| `$app/environment` | `$app/env` |
| `invalidateAll` | `refreshAll` |
| `pushState`, `replaceState` | `goto(url, { shallow: true })` |

Sebelum menulis kode, baca [panduan migrasi](https://svelte.dev/docs/kit/migrating-to-sveltekit-3), [variabel lingkungan](https://svelte.dev/docs/kit/environment-variables), dan [adaptor Vercel](https://svelte.dev/docs/kit/adapter-vercel). Menambahkan `/llms.txt` di akhir alamat memberi versi teks.

## 8. Jebakan di komputer ini

- `node` lewat Git Bash gagal dengan `Permission denied`. Jalankan Node dari **PowerShell**.
- PowerShell 5.1 tidak mengenal `&&`. Pisahkan perintahnya.
- `Out-File` bisa menambahkan BOM. Berkas JSON sebaiknya ditulis dari skrip Node.
- Perintah interaktif tidak bisa dijawab agen. Selalu beri semua pilihan di baris perintah.
- `pnpm doctor` adalah perintah bawaan pnpm. Skrip kita dijalankan dengan `pnpm run doctor`.
