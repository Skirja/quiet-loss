# DEPLOY: menerbitkan Quiet Loss

Semua perintah dari akar repo, di PowerShell. Vercel mengambil kode dari GitHub, jadi **tiap push ke `main` menerbitkan ulang situsnya**. Tidak ada basis data yang perlu disiapkan.

## 1. Sebelum mulai

1. Baca halaman `/terms` dan `/privacy` di situs lokal. Keduanya ringkasan yang jujur, bukan nasihat hukum.
2. Pastikan hasil terakhir hijau:

```powershell
pnpm verify
```

3. Minta kejelasan ke OpenCode soal menerbitkan rekaman. Syarat mereka melarang pengambilan Output secara terprogram dan membatasi pemakaian untuk keperluan internal, sementara dokumentasinya menyediakan API untuk aplikasi. Lihat [notes-providers.md](reference/notes-providers.md) bagian 1.9.

## 2. Kode sumber

Repo ada di <https://github.com/Skirja/quiet-loss>. Syarat ChatGPT mewajibkan kode terbuka.

`.env.keys` tidak ikut ke GitHub: ia ada di `.gitignore`, dan `pnpm verify` mencari nilainya di berkas, riwayat git, dan hasil build. Karena itu terbitkan lewat GitHub, bukan dengan `vercel deploy` dari komputer. Perintah itu mengunggah seluruh folder dan **tidak membaca `.gitignore`**; `.vercelignore` ada sebagai pengaman bila suatu saat dipakai.

## 3. Vercel

1. Buka <https://vercel.com/new>, masuk dengan GitHub, lalu **Import** repo `Skirja/quiet-loss`.
2. **Root Directory:** `apps/web`. Opsi menyertakan berkas di luar Root Directory tetap menyala, karena build membutuhkan `packages/` dan `data/published/`. Pilihan lain biarkan seperti bawaannya.
3. Di **Environment Variables**, isi dua ini:

| Nama | Isi |
|---|---|
| `ACCOUNT_COOKIE_SECRET` | Nilai acak dari perintah di bawah |
| `PUBLIC_SOURCE_URL` | `https://github.com/Skirja/quiet-loss` |

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

4. Tekan **Deploy**.

Tanpa `ACCOUNT_COOKIE_SECRET`, akun lewat server kita (OpenCode, ChatGPT, dan API key) mati; sisanya tetap jalan. Variabel lain baru diperlukan di bagian 5 dan 6. `QL_FAKE_PROVIDERS` jangan diisi: itu hanya untuk uji, dan diabaikan di Vercel.

## 4. Periksa setelah terbit

| Coba | Yang benar |
|---|---|
| `/blind-stall` sampai selesai | Lima transaksi, lalu tirai terbuka |
| `/talk-down` dengan **AI Wallet** dan dengan **OpenCode** | Masuk, lalu satu jawaban. **Ini belum pernah diuji dengan akun asli.** |
| **Stop** saat AI berpikir | Pemakaian di akun AI-mu berhenti bertambah. Di komputer ini terbukti; di Vercel belum diuji. Vercel hanya meneruskan pembatalan ke fungsi dengan `supportsCancellation`, yang ditambahkan `apps/web/vite.config.ts` ke fungsi chat setelah build. Bila tetap tidak berhenti, periksa apakah nilai itu ada di `.vc-config.json` milik `/api/ai/chat`. |
| `https://DOMAIN/mcp/server-card` | JSON dengan alamat situsmu |

## 5. Site key TensorPass (boleh dilewati)

Menyalakan tombol masuk **TensorPass** di lembar akun dan mendaftarkan situs di Explore. Jawaban gratisnya tetap mati, karena kode memakai `freeAnswers: false`.

```powershell
pnpm dlx @tensorpass/aiconnect@0.1.27 site-key DOMAIN
```

Isi `PUBLIC_TENSORPASS_SITE_KEY`, lalu terbitkan ulang. Belum diuji, karena membutuhkan akun TensorPass.

## 6. ChatGPT di web tayang

Kodenya sudah siap dan mati sampai disetujui. Selama itu tombolnya menampilkan tiga jalan lain.

1. Isi [formulir minat OpenAI](https://openai.com/form/sign-in-with-chatgpt-interest/). Sebutkan aplikasi yang dihosting dan *ChatGPT plan usage*.
2. Setelah diberi akses, daftarkan aplikasi di [OAuth apps](https://platform.openai.com/oauth-apps) dengan alamat kembali `https://DOMAIN/api/accounts/chatgpt/callback`, lalu tunggu tinjauannya.
3. Isi `OPENAI_SIWC_CLIENT_ID`, rahasianya bila ada, dan `CHATGPT_HOSTED_APPROVED=true`, lalu terbitkan ulang.

Belum ada dokumentasi publik untuk pemakaian paket ChatGPT di situs yang dihosting. Bila OpenAI memberi cakupan atau alur yang berbeda, ubah di `apps/web/src/lib/server/sso/chatgpt.ts`.

## 7. Memperbarui hasil

Bila menjalankan eksperimen lagi:

```powershell
pnpm lab status
```

```powershell
pnpm lab analyze
```

```powershell
pnpm lab publish
```

Lalu commit `data/` dan push.

## 8. Yang perlu diketahui

- Mengganti `ACCOUNT_COOKIE_SECRET` memutus semua akun yang sedang tersambung.
- Versi `@tensorpass/aiconnect-elements` dikunci. CSP memuat sidik jari gayanya; bila versinya dinaikkan, uji `Ask the Lab` akan gagal sampai `CHAT_STYLES` di `vite.config.ts` diperbarui.
