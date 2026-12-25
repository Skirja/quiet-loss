# DEPLOY: menerbitkan Quiet Loss

Semua perintah dari akar repo, di PowerShell.

## Jalan cepat: tayang tanpa Supabase

Cukup untuk ditunjukkan kepada orang. Yang belum jalan hanya permainan berdua dan pengiriman jawaban The Blind Stall; tombol permainan berdua tidak tampil. Supabase bisa menyusul lewat bagian 2.

1. Buka <https://vercel.com/new>, masuk dengan GitHub, lalu **Import** repo `Skirja/quiet-loss`.
2. **Root Directory:** `apps/web`. Pilihan lain biarkan seperti bawaannya.
3. Di **Environment Variables**, isi empat ini. Buat tiga nilai acak yang berbeda dengan perintah di bawah tabel bagian 3.

| Nama | Isi |
|---|---|
| `ACCOUNT_COOKIE_SECRET` | Nilai acak pertama |
| `RATE_LIMIT_SECRET` | Nilai acak kedua |
| `CRON_SECRET` | Nilai acak ketiga |
| `PUBLIC_SOURCE_URL` | `https://github.com/Skirja/quiet-loss` |

4. Tekan **Deploy**. Setelah jadi, buka alamatnya dan coba: rekaman, lalu **Say it** dengan AI Wallet, lalu dengan OpenCode.

Jalan ini mengambil kode dari GitHub, jadi `.env.keys` tidak mungkin ikut terunggah. Tiap push ke `main` menerbitkan ulang situsnya.

## 0. Sebelum mulai

1. Baca halaman `/terms` dan `/privacy` di situs lokal. Keduanya ringkasan yang jujur, bukan nasihat hukum.
2. Pastikan hasil terakhir hijau:

```powershell
pnpm verify
```

3. Minta kejelasan ke OpenCode soal menerbitkan rekaman. Syarat mereka melarang pengambilan Output secara terprogram dan membatasi pemakaian untuk keperluan internal, sementara dokumentasinya menyediakan API untuk aplikasi. Lihat [notes-providers.md](reference/notes-providers.md) bagian 1.9.

## 1. Kode sumber

Repo ada di <https://github.com/Skirja/quiet-loss>. Syarat ChatGPT mewajibkan kode terbuka. Alamatnya diisi di `PUBLIC_SOURCE_URL` pada langkah 3; selama kosong, tautan "Source code" tidak tampil.

`.env.keys` tidak ikut ke GitHub: ia ada di `.gitignore`, dan `pnpm verify` mencari nilainya di berkas, riwayat git, dan hasil build. **`vercel deploy` tidak membaca `.gitignore`.** Untuk itu ada `.vercelignore`; lihat bagian 3 butir 3.

## 2. Supabase Cloud

1. Buat proyek di dasbor Supabase, wilayah Singapura.
2. Kirim skemanya:

```powershell
pnpm exec supabase login
```

```powershell
pnpm exec supabase link --project-ref ID_PROYEK
```

```powershell
pnpm exec supabase db push --dry-run --remote
```

```powershell
pnpm exec supabase db push --remote
```

3. Di **Realtime Settings**, biarkan "Allow public access" menyala. Bel ruang memakai kanal publik yang hanya membawa nomor versi.
4. Di **Data API**, pastikan tabel baru tidak otomatis terbuka. Migrasi sudah mencabut semua izin `anon` dan `authenticated`.

**Jangan pernah** menjalankan `supabase db reset --remote`. Perintah itu menghapus basis data cloud.

## 3. Vercel

```powershell
pnpm dlx vercel@69.10.0 login
```

```powershell
pnpm dlx vercel@69.10.0 link --repo
```

1. **Root Directory** diatur ke `apps/web`, dan opsi menyertakan berkas di luar Root Directory tetap menyala. Build membutuhkan `packages/` dan `data/published/`.
2. Isi variabel ini untuk Production **dan Preview**. **Terbitan pertama proyek baru selalu menjadi Production, juga tanpa `--prod`**; terbitan berikutnya tanpa `--prod` adalah Preview. Tanpa variabelnya, akun dan ruang berdua tampak mati di sana. Beri Preview nilai acaknya sendiri. Isi sebelum build, karena aturan CSP dibentuk saat itu:

| Nama | Isi |
|---|---|
| `SUPABASE_URL`, `PUBLIC_SUPABASE_URL` | Alamat proyek Supabase |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
| `RATE_LIMIT_SECRET`, `CRON_SECRET`, `ACCOUNT_COOKIE_SECRET` | Tiga nilai acak berbeda, masing-masing 64 karakter heksadesimal |
| `PUBLIC_SOURCE_URL` | Alamat repo, diawali `https://` |
| `CHATGPT_HOSTED_APPROVED` | `false` |
| `OPENAI_SIWC_CLIENT_ID`, `OPENAI_SIWC_CLIENT_SECRET` | Kosong |
| `PUBLIC_TENSORPASS_SITE_KEY` | Kosong dulu |

Satu nilai acak bisa dibuat dengan:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`QL_FAKE_PROVIDERS` jangan diisi. Itu hanya untuk uji, dan diabaikan di Vercel.

3. Periksa dulu apa yang akan diunggah. Perintah ini **tidak boleh** mencetak apa pun. Tanpa `--json`, daftar berkasnya tidak ditampilkan:

```powershell
pnpm dlx vercel@69.10.0 deploy --dry --json | Select-String '\.env'
```

4. Coba, lalu terbitkan:

```powershell
pnpm dlx vercel@69.10.0 deploy
```

```powershell
pnpm dlx vercel@69.10.0 --prod
```

Yang kosong mematikan bagiannya sendiri saja: tanpa Supabase, ruang berdua dan pengiriman jawaban mati; tanpa `ACCOUNT_COOKIE_SECRET`, akun lewat server kita mati. The Blind Stall dan The Lab tetap jalan.

## 4. Periksa setelah terbit

| Coba | Yang benar |
|---|---|
| `/blind-stall` sampai selesai | Lima transaksi, tirai terbuka, kirim lalu hapus jawaban |
| `/talk-down` dengan **OpenCode** | Masuk, pilih ruang kerja, satu jawaban. **Ini belum pernah diuji dengan akun asli.** |
| **Stop** saat AI berpikir | Pemakaian di akun AI-mu berhenti bertambah. Di komputer ini terbukti; di Vercel belum diuji. Vercel hanya meneruskan pembatalan ke fungsi dengan `supportsCancellation`, yang ditambahkan `apps/web/vite.config.ts` ke fungsi chat setelah build. Bila tetap tidak berhenti, periksa apakah nilai itu ada di `.vc-config.json` milik `/api/ai/chat`. |
| `/market/room` di dua perangkat | Kabar sampai dalam dua detik |
| Dasbor Vercel, **Cron Jobs** | `/api/cron/sweep` sekali sehari |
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

Lalu commit `data/` dan terbitkan ulang. Mengubah rekaman The Blind Stall mengganti nomor versinya, sehingga jawaban E3 yang lama tidak dihitung bersama yang baru.

## 8. Yang perlu diketahui

- **Supabase gratis menjeda proyek** yang sepi sekitar 7 hari. Saat itu ruang berdua dan pengiriman jawaban mati, sisanya tetap jalan.
- Cron Vercel tidak diulang bila gagal. Pembersihan yang terlewat dikejar keesokan harinya, dan pembuatan ruang juga membersihkan.
- `crons` di `vercel.json` kini fitur lama Vercel. Penggantinya, Schedules, masih Beta.
- Mengganti `ACCOUNT_COOKIE_SECRET` memutus semua akun yang sedang tersambung.
- Versi `@tensorpass/aiconnect-elements` dikunci. CSP memuat sidik jari gayanya; bila versinya dinaikkan, uji `Ask the Lab` akan gagal sampai `CHAT_STYLES` di `vite.config.ts` diperbarui.
