# Catatan platform: SvelteKit 3, Svelte 5, Supabase, Vercel, MCP

Dibaca 24 Desember 2026. Ini catatan rujukan, bukan dokumen yang menang. Bagian 1 berisi hal di SETUP dan SDD yang perlu diperbaiki.

**Arti tanda**

| Tanda | Arti |
|---|---|
| **DIUJI** | Dijalankan di proyek coba di luar repo: Windows, Node 26.12.1, Kit 3.7.0, Svelte 5.63.0, adapter 7.0.5, supabase-js 2.121.0, MCP SDK 1.32.3 |
| **DOK** | Tertulis di dokumentasi resmi |
| **SUMBER** | Dibaca di kode sumber paket |
| **BELUM DIUJI** | Ditulis dari dokumen atau sumber, belum pernah dijalankan |

## 1. Yang bertentangan dengan SETUP dan SDD

### Harus diperbaiki

| # | Dokumen kita | Yang benar | Bukti |
|---|---|---|---|
| 1 | SETUP 2 memasang MCP SDK tanpa `zod` | `zod` adalah *peer* wajib. `registerTool` hanya menerima skema Zod, bukan Valibot. Tambahkan `pnpm --filter web add zod`. Aturan "Valibot untuk semua masukan luar" (SETUP 1, SDD 3) perlu pengecualian untuk alat MCP. | SUMBER, README v1.x |
| 2 | SDD 7: `Origin` harus sama untuk **semua** `POST` dan `DELETE` | `/mcp` harus dikecualikan. Klien MCP di luar browser tidak mengirim `Origin`. | DIUJI |
| 3 | SDD 7: browser bertanya tiap 4 detik hanya bila Realtime tidak tersambung | Tidak cukup. `SUBSCRIBED` bisa datang sebelum aliran dari Postgres siap, dan pesan sebelum itu hilang tanpa galat. Pakai `replication_ready: true` dan tetap bertanya sampai ada tanda siap. Lihat bagian 8. | DOK, SUMBER |
| 4 | SDD 7: ruang dihapus paling lambat sehari kemudian; SDD 8: cron "menjamin" dua hari | Dua hal meleset. (a) Tiap `realtime.send` menyimpan satu baris di `realtime.messages` selama 72 jam atau lebih, berisi topik dan nomor versi. (b) Cron Vercel tidak diulang bila gagal dan kadang terlewat. Tulis di halaman privasi, dan ganti "menjamin" dengan "biasanya". | DOK |
| 5 | SDD 10: CSP cukup diatur di opsi `csp` | Halaman prerender memakai `<meta>`, dan `frame-ancestors` dibuang di sana. Halaman itu juga tidak melewati `hooks.server.ts`. Tambahkan `X-Frame-Options` dan kawan-kawan di `vercel.json`. | DIUJI (HTML), DOK |
| 6 | SDD 2: folder rute `.well-known` | Pakai `src/routes/[x+2e]well-known/`. TypeScript bermasalah dengan folder berawalan titik. | DOK, DIUJI |

### Perlu diketahui

| # | Hal | Bukti |
|---|---|---|
| 7 | **Cron Jobs Vercel kini fitur lama.** Penggantinya Schedules, masih Beta. `crons` tetap jalan di semua paket. Saran: tetap `crons`, dan catat di `DEPLOY.md`. | DOK |
| 8 | **MCP SDK 1.x tinggal dirawat** dan berhenti di spesifikasi 2025-11-25. Versi stabil sekarang 2.x, paket `@modelcontextprotocol/server` (2.6.0). `McpToolSource` di AI Connect 0.1.27 melayani 2026-07-28 dan 2025-11-25, jadi 1.32.3 masih cocok. | README v1.x, SUMBER |
| 9 | SETUP 7 belum menyebut beberapa perubahan Kit 3 yang akan kena di proyek ini. Lihat bagian 2. | DOK |
| 10 | Tiap variabel di `src/env.ts` tanpa skema opsional **wajib ada saat build dan saat mulai**. Bila variabel Supabase kosong, seluruh aplikasi gagal, termasuk halaman yang tidak memakai basis data. N-07 hanya terpenuhi bila variabelnya ada tetapi layanannya mati. | DOK |
| 11 | Setelah `supabase db reset`, bel bisa diam sampai satu klien pernah tersambung, karena `realtime.send` tidak membuat partisi harian. Uji pgTAP harus bisa melewati kasus ini. | DOK |
| 12 | `pnpm --filter web build` di Windows memakai symlink. Di komputer ini berhasil karena Developer Mode menyala. Di Windows lain bisa gagal dengan `EPERM`. | SUMBER, DIUJI |
| 13 | supabase-js berukuran 63 KB gzip, setengah dari anggaran N-03. Muat hanya di ruang berdua. `@supabase/realtime-js` saja 18 KB. | DIUJI |
| 14 | Dokumen adapter menulis batas waktu Hobby 10 detik. Dokumen Vercel yang lebih baru menulis 300 detik. Ikuti Vercel. | DOK |

### Sudah cocok

- Nama di `supabase start -x` pada SETUP 3 semuanya sah di CLI 3.8.0.
- `api.auto_expose_new_tables`, `api.schemas`, dan `project_id` ada di `config.jsonc`. `api.max_rows` memang 1.000.
- `gen types --lang typescript`, `db push --dry-run --remote`, dan `status --output json` sah.
- Kuota Realtime gratis: 200 koneksi, 100 pesan per detik.
- Vercel mendukung Node 22, 24, dan 26 (bawaan). Cron Hobby paling sering sekali sehari.
- Tanda tangan `realtime.send` di `0001_init.sql` cocok dengan sumber Realtime.

## 2. SvelteKit 3: yang belum ada di SETUP 7

| Lama | Sekarang |
|---|---|
| `json(...)`, `text(...)` dari `@sveltejs/kit` | Usang. Pakai `Response.json(...)`, `new Response(...)` |
| `error(404, { … })` | Argumen kedua selalu string. Properti tambahan di argumen ketiga. |
| `redirect(302, 'https://luar')` | Harus `redirect(302, url, { external: true })` atau daftar origin. **Kena di SSO ChatGPT.** |
| Tipe `Handle` dari `@sveltejs/kit` | Dari `@sveltejs/kit/hooks` |
| `$app/stores` | Dihapus. Pakai `$app/state`. |
| `base`, `assets` dari `$app/paths` | `resolve('/rute')`, `asset('berkas.png')` tanpa garis miring depan |
| `src/params/*.ts` | Satu berkas `src/params.ts` dengan `defineParams` |
| `csrf.checkOrigin` | Dihapus. Ada `csrf.trustedOrigins`. |
| `use:enhance` | `{@attach enhance()}` sejak Kit 3.7 |
| `goto(url, { replaceState, noScroll, keepFocus })` | `{ replace }`, `{ reset: false }` |

- `handleError` kini menerima **semua** galat, dibedakan lewat `kind`: `app`, `framework`, `validation`, `unknown`.
- `cookies.set` memakai `path: '/'` bila tidak disebut.
- Berkas bernama `server.ts` atau `*.server.ts`, dan semua folder `server` di luar `src/routes`, hanya boleh dipakai server.
- `$env/*`, `pushState`, dan `invalidateAll` masih ada, tetapi usang.
- Runtime `edge` sudah tidak didukung adapter Vercel.
- `page.url` hanya-baca. Salin dengan `new URL(page.url.href)` bila perlu diubah.
- Pemeriksaan CSRF bawaan hanya untuk isi seperti formulir atau tanpa `Content-Type`, dan **hanya di produksi**. `POST` JSON tidak diperiksa, jadi pemeriksaan sendiri di `hooks.server.ts` tetap perlu.
- `load` tidak boleh mengubah keadaan bersama, dan variabel modul di server dipakai bersama semua pengunjung.

## 3. `vite.config.ts` (DIUJI)

```ts
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { LOCAL_CONNECT_SOURCES } from '@tensorpass/aiconnect/local-connection';
import { defineConfig, loadEnv } from 'vite';

type KitOptions = NonNullable<Parameters<typeof sveltekit>[0]>;
type Source = NonNullable<NonNullable<NonNullable<KitOptions['csp']>['directives']>['connect-src']>[number];

export default defineConfig(({ mode }) => {
	// Vite does not put .env files on process.env while this file is evaluated.
	const env = loadEnv(mode, process.cwd(), 'PUBLIC_');
	const supabase = new URL(env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321');
	const supabaseWs = `${supabase.protocol === 'https:' ? 'wss' : 'ws'}://${supabase.host}`;

	return {
		plugins: [
			sveltekit({
				compilerOptions: {
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: adapter({ regions: ['sin1'] }),
				csp: {
					mode: 'auto', // nonces for dynamic pages, hashes for prerendered ones
					directives: {
						'default-src': ['self'],
						'script-src': ['self'],
						'style-src': ['self'],
						'style-src-attr': ['unsafe-inline'],
						'img-src': ['self', 'data:', 'blob:'],
						'font-src': ['self'],
						'connect-src': [
							'self',
							'https://openrouter.ai',
							'https://plan.tensorpass.app',
							supabase.origin as Source,
							supabaseWs as Source,
							...(LOCAL_CONNECT_SOURCES as readonly Source[])
						],
						'object-src': ['none'],
						'base-uri': ['self'],
						'form-action': ['self'],
						'frame-ancestors': ['none']
					}
				}
			})
		],
		server: { host: '127.0.0.1', port: 5173, strictPort: true }
	};
});
```

- Di `apps/web`, impor `defineConfig` dari `vitest/config` dan `loadEnv` dari `vite`, lalu pertahankan blok `test` dari `sv create` sebagai kunci di samping `server`. Bentuk itu juga DIUJI: tipe bersih, dan `$app/env/public` serta `#lib` bekerja di dalam Vitest.
- Kata kunci ditulis tanpa tanda kutip: `'self'`, bukan `"'self'"`. Kit yang menambahkannya.
- CSP dibentuk **saat build**. Di Vercel, `PUBLIC_SUPABASE_URL` harus sudah ada saat build.
- `style-src-attr 'unsafe-inline'` ada karena `app.html` bawaan memuat `style="display: contents"`, dan atribut `style=` hasil SSR juga butuh izin itu. Skrip tetap ketat. Bila semua atribut `style` dihapus, baris ini bisa ikut dihapus.
- Saat `pnpm dev`, Kit menambah `'unsafe-inline'` ke `style-src`. Uji CSP harus memakai hasil build.
- Hanya HTML yang diperiksa. Perilaku CSP di browser sungguhan **BELUM DIUJI**; ujilah di Playwright dengan mendengarkan galat konsol.

## 4. `src/env.ts` (DIUJI)

```ts
import { defineEnvVars } from '@sveltejs/kit/env';
import * as v from 'valibot';

const secret32 = v.pipe(v.string(), v.minLength(32));
const optionalText = v.optional(v.string(), '');

export const variables = defineEnvVars({
	SUPABASE_URL: { schema: v.pipe(v.string(), v.url()) },
	SUPABASE_SECRET_KEY: { schema: v.pipe(v.string(), v.startsWith('sb_secret_')) },
	RATE_LIMIT_SECRET: { schema: secret32 },
	CRON_SECRET: { schema: secret32 },
	ACCOUNT_COOKIE_SECRET: { schema: secret32 },
	CHATGPT_HOSTED_APPROVED: {
		schema: v.pipe(
			v.optional(v.picklist(['true', 'false', '']), 'false'),
			v.transform((s) => s === 'true')
		)
	},
	OPENAI_SIWC_CLIENT_ID: { schema: optionalText },
	OPENAI_SIWC_CLIENT_SECRET: { schema: optionalText },
	PUBLIC_SUPABASE_URL: { public: true, schema: v.pipe(v.string(), v.url()) },
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		schema: v.pipe(v.string(), v.startsWith('sb_publishable_'))
	},
	PUBLIC_TENSORPASS_SITE_KEY: { public: true, schema: optionalText }
});
```

- Awalan `PUBLIC_` tidak berarti apa-apa lagi. Yang menentukan adalah `public: true`.
- Impor: `import { SUPABASE_SECRET_KEY } from '$app/env/private'` dan `import { PUBLIC_SUPABASE_URL } from '$app/env/public'`.
- Bawaannya dibaca saat aplikasi mulai. `static: true` menanamnya saat build.
- `building`, `browser`, `dev`, dan `version` berasal dari `$app/env`.
- `CRON_SECRET` harus berisi karakter yang sah di header. Pakai heksadesimal.

## 5. Impor `#lib` dan rute server

`apps/web/package.json` buatan `sv` sudah memuat `imports` untuk `#lib` dan `#lib/*`. Tulis ekstensi `.js` untuk berkas `.ts`, dan `.svelte` untuk komponen:

```ts
import { db } from '#lib/server/supabase.js';
import Stage from '#lib/stage/Stage.svelte';
```

### `src/lib/server/supabase.ts` (DIUJI tanpa basis data)

```ts
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_SECRET_KEY, SUPABASE_URL } from '$app/env/private';
import type { Database } from './database.types.js';

export const db = createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});
```

Yang diuji tanpa tipe `Database`, karena berkasnya belum ada.

### `src/routes/api/rooms/[id]/act/+server.ts` (DIUJI: 400, 403, 413, 503)

Jalur berhasil dan 409 **BELUM DIUJI**, karena butuh Supabase.

```ts
import { error } from '@sveltejs/kit';
import * as v from 'valibot';
import { db } from '#lib/server/supabase.js';
import type { RequestHandler } from './$types';

const MAX_BYTES = 2048;
const Body = v.strictObject({
	version: v.pipe(v.number(), v.integer(), v.minValue(0)),
	message: v.variant('type', [
		v.strictObject({ type: v.literal('stop') }),
		v.strictObject({ type: v.literal('seal'), hash: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)) })
	])
});

export const POST: RequestHandler = async ({ params, request }) => {
	if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) error(413, 'Too large');
	const text = await request.text();
	if (new TextEncoder().encode(text).length > MAX_BYTES) error(413, 'Too large');

	let json: unknown;
	try {
		json = JSON.parse(text);
	} catch {
		error(400, 'Invalid JSON');
	}
	const body = v.safeParse(Body, json);
	if (!body.success) error(400, 'Invalid message');

	for (let attempt = 0; attempt < 3; attempt++) {
		const { data: room, error: readError } = await db
			.from('rooms')
			.select('version, state')
			.eq('id', params.id)
			.gt('expires_at', new Date().toISOString())
			.maybeSingle();
		if (readError) error(503, 'Rooms are unavailable');
		if (!room) error(404, 'Room not found');

		// TODO: check x-room-token, then next = engine(room.state, body.output.message, Date.now())
		const next = room.state;
		const { data: written, error: writeError } = await db
			.from('rooms')
			.update({ state: next, version: room.version + 1 })
			.eq('id', params.id)
			.eq('version', room.version)
			.select('version')
			.maybeSingle();
		if (writeError) error(503, 'Rooms are unavailable');
		if (written) return Response.json({ version: written.version });
	}
	error(409, 'Room changed, try again');
};
```

- `error()` melempar. Jangan memanggilnya di dalam `try` yang menangkap semua galat.
- Layout tidak berlaku untuk `+server.ts`. Pemeriksaan bersama diletakkan di `handle`.

## 6. `src/hooks.server.ts` (DIUJI)

```ts
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const handle: Handle = async ({ event, resolve }) => {
	const { request, url, route } = event;

	// SvelteKit only checks Origin for form-like content types, and only in production.
	if (UNSAFE.has(request.method) && route.id !== '/mcp') {
		if (request.headers.get('origin') !== url.origin) {
			return Response.json({ message: 'Cross-origin request refused' }, { status: 403 });
		}
	}

	const response = await resolve(event);
	// Only dynamic responses pass through here. Prerendered pages need vercel.json headers.
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'no-referrer');
	return response;
};

export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind !== 'unknown') return; // keep the safe default
	const name = error instanceof Error ? error.name : 'Unknown';
	console.error('request failed', event.route.id, name); // never log bodies, cookies or headers
	return { message: 'Something went wrong' };
};
```

- `Response.redirect()` menghasilkan header yang tidak bisa diubah, sehingga `headers.set` di atas akan galat. Di rute sendiri pakai `redirect()` dari Kit.
- `handle` juga berjalan saat prerender. Pakai `building` untuk melewati hal yang butuh layanan luar.

## 7. Prerender dan data terbitan (DIUJI)

`src/lib/server/published.ts`:

```ts
// Vite resolves this at build time, so the files are bundled into the function.
const replayFiles = import.meta.glob('../../../../../data/published/replays/*.json', {
	import: 'default'
});

export async function loadReplay(id: string): Promise<unknown | null> {
	const load = replayFiles[`../../../../../data/published/replays/${id}.json`];
	return load ? await load() : null;
}

export const replayIds = Object.keys(replayFiles)
	.map((path) => path.slice(path.lastIndexOf('/') + 1, -'.json'.length))
	.filter((id) => id !== 'index');
```

`src/routes/lab/replays/[id]/+page.server.ts`:

```ts
import { error } from '@sveltejs/kit';
import { loadReplay, replayIds } from '#lib/server/published.js';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;
export const entries: EntryGenerator = () => replayIds.map((id) => ({ id }));

export const load: PageServerLoad = async ({ params }) => {
	const replay = await loadReplay(params.id);
	if (!replay) error(404, 'Unknown replay');
	return { replay };
};
```

- Pola yang sama bekerja untuk berkas JSON: `src/routes/data/reveals/[id].json/+server.ts` dengan `prerender`, `entries`, dan `GET`.
- `import.meta.glob` ke folder di luar akar Vite berhasil saat dev dan build. Argumennya harus teks tetap. Yang diuji folder luar serupa, bukan `data/published` yang asli.
- Jangan memakai `node:fs` saat berjalan di Vercel. Berkasnya tidak ikut terkirim.
- Bila belum ada satu pun rekaman, `entries` kosong dan build **gagal**. Dengan `prerender = 'auto'` build berhasil. Pakai itu sampai data ada, lalu kembalikan ke `true`. DIUJI
- Rute prerender sebaiknya punya ekstensi. Berkas tanpa ekstensi dari `+server.ts` tidak diberi tipe isi oleh adapter Vercel (SUMBER). Karena itu `/mcp/server-card` dibiarkan dinamis.
- `url.searchParams` tidak boleh dibaca saat prerender.
- Vercel mengizinkan build membaca berkas di luar Root Directory, kecuali pilihannya dimatikan (DOK).

## 8. Supabase Realtime Broadcast

### Fakta

- Tanda tangan: `realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void`. Bawaannya **privat**; kita mengirim `false`.
- Sisi browser harus `private: false` juga. Bila tidak sama, pesan tidak sampai.
- Bila `payload` berupa objek tanpa `id`, fungsi itu menambahkan `id` acak.
- Galat di dalamnya ditelan menjadi peringatan `WarnSendingBroadcastMessage`. Tulisan ruang tetap berhasil walau bel gagal.
- Kanal publik memakai kunci `sb_publishable_…` tanpa login. Siapa pun yang punya kunci itu dan tahu topiknya bisa mendengar **dan mengirim**. Isi pesan tidak boleh dipercaya, seperti di SDD.
- Pilihan "Allow public access" di Realtime Settings cloud harus tetap menyala. Itu bawaannya.
- Sambungan publik paling lama 24 jam.

### `src/lib/room/bell.ts` (tipe dan build DIUJI, sambungan sungguhan BELUM DIUJI)

```ts
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';

const POLL_MS = 4000;
let client: Promise<SupabaseClient> | undefined;

// Loaded on demand so supabase-js never reaches the front page bundle.
const connect = () =>
	(client ??= import('@supabase/supabase-js').then(({ createClient }) =>
		createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
			auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
		})
	));

/** Calls `refresh` whenever the room may have changed. Returns a stop function. */
export function listenToRoom(topic: string, refresh: () => void): () => void {
	let stopped = false;
	let channel: RealtimeChannel | undefined;
	let timer: ReturnType<typeof setInterval> | undefined;

	const poll = (on: boolean) => {
		clearInterval(timer);
		timer = on && !stopped ? setInterval(refresh, POLL_MS) : undefined;
	};
	poll(true); // until the bell is proven to work

	void connect()
		.then((supabase) => {
			if (stopped) return;
			channel = supabase
				.channel(`room:${topic}`, {
					config: { private: false, broadcast: { replication_ready: true } }
				})
				// The payload is never trusted: a public topic accepts messages from anyone.
				.on('broadcast', { event: 'changed' }, () => refresh())
				.on('system', {}, (payload) => {
					if (payload.extension !== 'system') return;
					poll(payload.status !== 'ok');
					refresh(); // catch anything written before the stream was ready
				})
				.subscribe((status) => {
					if (stopped) return;
					if (status !== 'SUBSCRIBED') poll(true);
				});
		})
		.catch(() => poll(true));

	return () => {
		stopped = true;
		poll(false);
		if (channel) void client?.then((supabase) => supabase.removeChannel(channel!));
	};
}
```

Di komponen:

```svelte
<script lang="ts">
	import { listenToRoom } from '#lib/room/bell.js';
	let { topic, refresh }: { topic: string; refresh: () => void } = $props();
	$effect(() => listenToRoom(topic, refresh));
</script>
```

- Bila tanda siap tidak pernah datang, browser terus bertanya tiap 4 detik. Itu cadangan yang aman.
- `replication_ready` didukung server Realtime 2.194.4, versi yang dipakai CLI 3.8.0 (SUMBER).
- `refresh` harus mengabaikan balasan dengan `version` lebih kecil dari yang sudah tampil, karena dua `GET` bisa selesai terbalik.

## 9. Supabase CLI 3.8.0

| Perintah | Catatan |
|---|---|
| `supabase init` | Membuat `config.jsonc` dan `README.md`. Tidak bertanya. Tawaran "experimental stack" diabaikan. DIUJI |
| `supabase migration new init` | `supabase/migrations/<waktu>_init.sql`. DIUJI |
| `supabase start -x …` | Nama sah: `gotrue, realtime, storage-api, imgproxy, kong, mailpit, postgrest, postgres-meta, studio, edge-runtime, logflare, vector, supavisor` |
| `supabase status -o json` | Lihat di bawah |
| `supabase db reset` | Membangun ulang kontainer Postgres, lalu migrasi dan seed. Bawaannya lokal. |
| `supabase test new <nama>` | Kerangka uji pgTAP |
| `supabase test db` | Menjalankan `.sql` dan `.pg` di `supabase/tests`. Memasang pgTAP lalu mencabutnya lagi. |
| `supabase gen types --lang typescript` | Bawaannya lokal |

- `--local`, `--linked`, dan `--db-url` usang di versi 3. Lokal adalah bawaan.
- **Jangan mengecualikan `gotrue`.** Tanpa itu, `status` tidak mencetak kunci sama sekali (SUMBER).
- Matikan telemetri dengan `SUPABASE_TELEMETRY_DISABLED=1`.

### Nama kolom `status -o json` (SUMBER, belum dijalankan terhadap stack hidup)

| JSON | `.env.local` |
|---|---|
| `API_URL` | `SUPABASE_URL`, `PUBLIC_SUPABASE_URL` |
| `SECRET_KEY` | `SUPABASE_SECRET_KEY` |
| `PUBLISHABLE_KEY` | `PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| `DB_URL` | Untuk alat basis data |

`ANON_KEY`, `SERVICE_ROLE_KEY`, dan `JWT_SECRET` juga masih muncul. Jangan dipakai. "Stopped services: …" dicetak ke stderr dan wajar, karena sebagian layanan memang dilewati.

## 10. pgTAP

Simpan di `supabase/tests/database/rooms.test.sql`. **DIUJI** dengan `0001_init.sql` di PGlite dan tiruan `realtime.send`: 17 dari 17 lulus. Terhadap Supabase lokal **BELUM DIUJI**.

```sql
begin;
select plan(17);

-- 1. Closed to the browser roles
select ok((select relrowsecurity from pg_class where oid = 'public.rooms'::regclass), 'rooms has RLS on');
select policies_are('public', 'rooms', array[]::name[], 'rooms has no policies');
select policies_are('public', 'trials', array[]::name[], 'trials has no policies');
select table_privs_are('public', 'rooms', 'anon', array[]::text[], 'anon has no rights on rooms');
select table_privs_are('public', 'rooms', 'authenticated', array[]::text[], 'authenticated has no rights on rooms');
select table_privs_are('public', 'trials', 'anon', array[]::text[], 'anon has no rights on trials');
select function_privs_are('public', 'sweep_expired', array[]::text[], 'anon', array[]::text[], 'anon cannot sweep');

set local role anon;
select throws_ok('select * from public.rooms', '42501', null, 'anon cannot read rooms');
select throws_ok('select public.sweep_expired()', '42501', null, 'anon cannot call sweep_expired');
reset role;

-- 2. Optimistic writes
set local role service_role;
insert into public.rooms (id, state) values (repeat('a', 32), '{"phase":"waiting"}');
select results_eq(
  $$ with w as (update public.rooms set version = 1 where id = repeat('a', 32) and version = 0 returning 1)
     select count(*) from w $$,
  array[1::bigint], 'the first writer wins');
select results_eq(
  $$ with w as (update public.rooms set version = 1 where id = repeat('a', 32) and version = 0 returning 1)
     select count(*) from w $$,
  array[0::bigint], 'a stale version writes nothing');
reset role;

-- 3. The bell. realtime.send only warns when today's partition is missing, so skip instead of failing.
select case when to_regclass('realtime.messages_' || to_char(now(), 'YYYY_MM_DD')) is null
  then skip('no realtime partition for today, connect one client first', 1)
  else is(
    (select count(*) from realtime.messages m join public.rooms r on m.topic = 'room:' || r.topic::text
      where r.id = repeat('a', 32) and m.event = 'changed' and not m.private and m.payload ->> 'version' = '1'),
    1::bigint, 'one public bell with the new version')
end;

-- 4. Rate limit
select ok(public.hit_rate_limit('k', 2, 60), 'hit 1 of 2 is allowed');
select ok(public.hit_rate_limit('k', 2, 60), 'hit 2 of 2 is allowed');
select ok(not public.hit_rate_limit('k', 2, 60), 'hit 3 of 2 is refused');

-- 5. Sweep
update public.rooms set expires_at = now() - interval '1 minute' where id = repeat('a', 32);
select lives_ok('select public.sweep_expired()', 'sweep runs');
select is_empty('select 1 from public.rooms', 'expired rooms are gone');

select * from finish();
rollback;
```

- Bel yang dilewati di sini harus dibuktikan di uji dua pemain Playwright.
- Bila Docker mati, pgTAP bisa jalan di memori lewat `@electric-sql/pglite` 0.6.4 dan `@electric-sql/pglite-pgtap` 0.1.4. Peran, skema `extensions`, dan `realtime.send` harus dibuat tiruannya lebih dulu.

## 11. MCP tanpa sesi (DIUJI dengan klien resmi, dev dan preview)

`src/lib/server/mcp.ts`, satu alat sebagai contoh:

```ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import * as z from 'zod/v4';
import { loadReplay } from '#lib/server/published.js';

export function createMcpServer(): McpServer {
	const server = new McpServer({ name: 'quiet-loss', version: '1.0.0' });
	server.registerTool(
		'get_replay',
		{
			title: 'Get replay',
			description: 'Return one published negotiation by id.',
			inputSchema: { id: z.string().regex(/^[a-z0-9]{6,40}$/) },
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		async ({ id }) => {
			const replay = await loadReplay(id);
			if (!replay) return { isError: true, content: [{ type: 'text', text: 'Unknown replay id' }] };
			return { content: [{ type: 'text', text: JSON.stringify(replay) }] };
		}
	);
	return server;
}
```

`src/routes/mcp/+server.ts`:

```ts
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createMcpServer } from '#lib/server/mcp.js';
import type { RequestHandler } from './$types';

const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'POST, OPTIONS',
	'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-session-id',
	'access-control-expose-headers': 'mcp-protocol-version'
};

export const POST: RequestHandler = async ({ request }) => {
	// Stateless: a new server and transport per request. Reusing one throws.
	const server = createMcpServer();
	const transport = new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
		enableJsonResponse: true,
		maxRequestBodySize: 64 * 1024
	});
	await server.connect(transport);
	try {
		const response = await transport.handleRequest(request);
		for (const [name, value] of Object.entries(CORS)) response.headers.set(name, value);
		return response;
	} finally {
		await server.close();
	}
};

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });

// No standalone SSE stream and no sessions, so GET and DELETE answer 405.
const notAllowed: RequestHandler = () =>
	Response.json(
		{ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null },
		{ status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } }
	);
export const GET = notAllowed;
export const DELETE = notAllowed;
```

- `enableJsonResponse: true` membuat `server.close()` di `finally` aman. Dengan SSE, penutupan itu memotong aliran sebelum terkirim.
- `Accept` harus memuat `application/json` **dan** `text/event-stream`; bila tidak, balasannya 406.
- CORS terbuka aman di sini karena alatnya hanya-baca dan tidak memakai cookie. Hapus `CORS` bila hanya situs sendiri yang memanggil dari browser.
- Di hasil build, `DELETE /mcp` tanpa `Origin` dijawab 403 oleh Kit, bukan 405. Tidak berpengaruh pada klien tanpa sesi.
- `McpToolSource` dari AI Connect **BELUM DIUJI** terhadap rute ini.

## 12. Cron dan header Vercel

`src/routes/api/cron/sweep/+server.ts` (jalur 401 DIUJI):

```ts
import { createHash, timingSafeEqual } from 'node:crypto';
import { CRON_SECRET } from '$app/env/private';
import { db } from '#lib/server/supabase.js';
import type { RequestHandler } from './$types';

const digest = (text: string) => createHash('sha256').update(text).digest();

export const GET: RequestHandler = async ({ request }) => {
	const given = request.headers.get('authorization') ?? '';
	if (!timingSafeEqual(digest(given), digest(`Bearer ${CRON_SECRET}`))) {
		return new Response('Unauthorized', { status: 401 });
	}
	const { error } = await db.rpc('sweep_expired');
	return error ? new Response('Failed', { status: 500 }) : Response.json({ ok: true });
};
```

`apps/web/vercel.json` (**BELUM DIUJI** di Vercel):

```json
{
	"$schema": "https://openapi.vercel.sh/vercel.json",
	"crons": [{ "path": "/api/cron/sweep", "schedule": "17 19 * * *" }],
	"headers": [
		{
			"source": "/(.*)",
			"headers": [
				{ "key": "X-Content-Type-Options", "value": "nosniff" },
				{ "key": "Referrer-Policy", "value": "no-referrer" },
				{ "key": "X-Frame-Options", "value": "DENY" }
			]
		}
	]
}
```

- Jangan menaruh `Content-Security-Policy` di `vercel.json`. Ada risiko ia menimpa header ber-nonce dari Kit. Risiko ini dugaan, belum dibuktikan.
- Jadwal memakai UTC. Di Hobby waktunya bisa meleset sampai satu jam. `17 19 * * *` jatuh sekitar pukul 02.00 WIB.
- Vercel mengirim `Authorization: Bearer <CRON_SECRET>`, tidak mengikuti pengalihan, tidak mengulang bila gagal, dan bisa memanggil dua kali. `sweep_expired()` aman dipanggil berulang.
- Mengganti `CRON_SECRET` baru berlaku setelah terbit ulang.
- Bila nanti pindah ke Schedules, ganti `crons` dengan `schedules` dan isi `"requestMethod": "GET"`. Rutenya tidak berubah.
- Saat build, adapter memperingatkan bila `path` cron tidak punya handler `GET`.

## 13. Svelte 5 sampai 5.63

| Sejak | Yang berubah |
|---|---|
| 5.25 | Nilai `$derived` boleh ditimpa sementara, untuk tampilan optimistis |
| 5.29 | `{@attach fn}` pengganti `use:` |
| 5.40 | `createContext<T>()` memberi `[get, set, has]` bertipe |
| 5.61 | `$state.eager` membaca nilai terbaru di fungsi pembersih |
| 5.62 | **Usang:** `use:`, `class:nama`, mode lama. Baru: `onAnimationFrame`. |
| 5.63 | `$state.deep` dan `$derived.deep`. Peringatan untuk `<audio>` dan `<video>` yang berputar otomatis dengan suara. |

- Tulis `class={{ active: isActive }}` atau `class={['card', open && 'open']}`, bukan `class:active`.
- Runes di luar komponen hanya bekerja di berkas `.svelte.ts`.
- `$state` yang ditimpa tidak bisa diekspor langsung. Ekspor objek, kelas, atau fungsi pembaca.
- Jangan menyinkronkan keadaan lewat `$effect`; pakai `$derived`. `$effect` tidak jalan di server.
- Yang dibaca setelah `await` atau di dalam `setTimeout` tidak dilacak `$effect`.
- Saat berpindah antar-`[id]`, komponen halaman dipakai ulang. Nilai turunan dari `data` harus `$derived`.
- Keadaan per pengunjung jangan disimpan di modul yang ikut SSR. Pakai konteks.
- `await` di komponen masih eksperimental. Tidak dipakai.

## 14. Sumber dan kedalaman baca

| Sumber | Dibaca |
|---|---|
| [Migrasi Kit 3](https://svelte.dev/docs/kit/migrating-to-sveltekit-3), [variabel lingkungan](https://svelte.dev/docs/kit/environment-variables), [adapter Vercel](https://svelte.dev/docs/kit/adapter-vercel), [opsi plugin](https://svelte.dev/docs/kit/@sveltejs-kit-vite), [form actions](https://svelte.dev/docs/kit/form-actions), [state](https://svelte.dev/docs/kit/state-management), [page options](https://svelte.dev/docs/kit/page-options), [server-only](https://svelte.dev/docs/kit/server-only-modules) | Penuh |
| [load](https://svelte.dev/docs/kit/load), [hooks](https://svelte.dev/docs/kit/hooks), [routing](https://svelte.dev/docs/kit/routing), [advanced routing](https://svelte.dev/docs/kit/advanced-routing) | `load` hampir penuh, `hooks` hampir penuh, `routing` bagian `+server`, `advanced-routing` bagian Encoding |
| Svelte: [$state](https://svelte.dev/docs/svelte/$state), [$derived](https://svelte.dev/docs/svelte/$derived), [$effect](https://svelte.dev/docs/svelte/$effect), [$props](https://svelte.dev/docs/svelte/$props), [@attach](https://svelte.dev/docs/svelte/@attach), [context](https://svelte.dev/docs/svelte/context), [await](https://svelte.dev/docs/svelte/await-expressions) | Penuh |
| Changelog [Svelte](https://github.com/sveltejs/svelte/blob/main/packages/svelte/CHANGELOG.md) dan [Kit](https://github.com/sveltejs/kit/blob/main/packages/kit/CHANGELOG.md) | Hanya baris `feat` dan `breaking` sejak 5.57 dan 3.0 |
| Paket npm Kit 3.7.0, adapter 7.0.5, realtime-js 2.121.0, MCP SDK 1.32.3, AI Connect 0.1.27 | Berkas terkait saja |
| Supabase: [Broadcast](https://supabase.com/docs/guides/realtime/broadcast), [Authorization](https://supabase.com/docs/guides/realtime/authorization), [Settings](https://supabase.com/docs/guides/realtime/settings), [Limits](https://supabase.com/docs/guides/realtime/limits), [API keys](https://supabase.com/docs/guides/api/api-keys), [pgTAP](https://supabase.com/docs/guides/database/extensions/pgtap) | Bagian JavaScript dan SQL |
| [WarnSendingBroadcastMessage](https://supabase.com/kb/troubleshooting/realtime-warn-sending-broadcast-message) | Sebagian besar; ujungnya terpotong |
| [Supabase CLI 3.8.0](https://github.com/supabase/cli/tree/v3.8.0) | Teks `--help`, `config.jsonc` hasil `init`, sumber `status` dan `test db` |
| [Sumber Realtime](https://github.com/supabase/realtime) | Migrasi `realtime.send` terbaru dan pencarian `replication_ready` |
| [pgTAP](https://pgtap.org/documentation.html) | Cuplikan fungsi yang dipakai |
| Vercel: [mengelola cron](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs), [kuota cron](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing), [Schedules](https://vercel.com/docs/schedules), [migrasi cron](https://vercel.com/docs/schedules/migrate-from-cron-jobs), [durasi](https://vercel.com/docs/functions/configuring-functions/duration), [versi Node](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [vercel.json](https://vercel.com/docs/project-configuration/vercel-json) | Bagian terkait |
| [README MCP SDK v1.x](https://github.com/modelcontextprotocol/typescript-sdk/tree/v1.x) | Bagian awal |

**NOT READ:** dokumentasi MCP SDK v2 dan spesifikasi 2026-07-28; halaman `kit/configuration` (404, isinya pindah ke `@sveltejs-kit-vite`); panduan konfigurasi CLI Supabase selain hasil `init`; protokol dan kode galat Realtime; remote functions.

**Belum dijalankan sama sekali:** `supabase start`, Realtime sungguhan, `supabase test db`, dan penerbitan ke Vercel.
