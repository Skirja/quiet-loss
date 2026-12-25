# Catatan platform: SvelteKit 3, Svelte 5, Vercel, MCP

Dibaca 24 Desember 2026. Ini catatan rujukan, bukan dokumen yang menang.

**Arti tanda**

| Tanda | Arti |
|---|---|
| **DIUJI** | Dijalankan di proyek coba di luar repo: Windows, Node 26.12.1, Kit 3.7.0, Svelte 5.63.0, adapter 7.0.5, MCP SDK 1.32.3 |
| **DOK** | Tertulis di dokumentasi resmi |
| **SUMBER** | Dibaca di kode sumber paket |
| **BELUM DIUJI** | Ditulis dari dokumen atau sumber, belum pernah dijalankan |

## 1. Yang perlu diketahui

- `zod` adalah *peer* wajib MCP SDK. `registerTool` hanya menerima skema Zod, bukan Valibot. (SUMBER)
- `/mcp` harus dikecualikan dari pemeriksaan `Origin`: klien MCP di luar browser tidak mengirimnya. (DIUJI)
- Halaman prerender memakai CSP lewat `<meta>`. `frame-ancestors` dibuang di sana, dan halamannya tidak melewati `hooks.server.ts`. Karena itu `X-Frame-Options` dan kawan-kawan ada di `vercel.json`. (DIUJI, DOK)
- Folder rute `.well-known` ditulis `src/routes/[x+2e]well-known/`. TypeScript bermasalah dengan folder berawalan titik. (DIUJI)
- MCP SDK 1.x tinggal dirawat dan berhenti di spesifikasi 2025-11-25. `McpToolSource` di AI Connect 0.1.27 melayani 2026-07-28 dan 2025-11-25, jadi 1.32.3 masih cocok. (SUMBER)
- Variabel di `src/env.ts` tanpa skema pilihan **wajib ada saat build dan saat mulai**. (DOK)
- `pnpm --filter web build` di Windows memakai symlink. Tanpa Developer Mode bisa gagal dengan `EPERM`. (DIUJI)
- Dokumen adapter menulis batas waktu Hobby 10 detik. Dokumen Vercel yang lebih baru menulis 300 detik. Ikuti Vercel. (DOK)
- Vercel mendukung Node 22, 24, dan 26 (bawaan). (DOK)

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

Isinya ada di [vite.config.ts](../../apps/web/vite.config.ts).

- Di `apps/web`, impor `defineConfig` dari `vitest/config`, lalu pertahankan blok `test` dari `sv create` sebagai kunci di samping `server`. Bentuk itu juga DIUJI: tipe bersih, dan `$app/env/public` serta `#lib` bekerja di dalam Vitest.
- CSP dibentuk **saat build**.
- Kata kunci ditulis tanpa tanda kutip: `'self'`, bukan `"'self'"`. Kit yang menambahkannya.
- `style-src-attr 'unsafe-inline'` ada karena `app.html` bawaan memuat `style="display: contents"`, dan atribut `style=` hasil SSR juga butuh izin itu. Skrip tetap ketat. Bila semua atribut `style` dihapus, baris ini bisa ikut dihapus.
- Saat `pnpm dev`, Kit menambah `'unsafe-inline'` ke `style-src`. Uji CSP harus memakai hasil build.
- Hanya HTML yang diperiksa. Perilaku CSP di browser sungguhan **BELUM DIUJI**; ujilah di Playwright dengan mendengarkan galat konsol.

## 4. `src/env.ts` (DIUJI)

Isinya ada di [env.ts](../../apps/web/src/env.ts).

- Awalan `PUBLIC_` tidak berarti apa-apa lagi. Yang menentukan adalah `public: true`.
- Impor: `import { ACCOUNT_COOKIE_SECRET } from '$app/env/private'` dan `import { PUBLIC_SOURCE_URL } from '$app/env/public'`.
- Bawaannya dibaca saat aplikasi mulai. `static: true` menanamnya saat build.
- `building`, `browser`, `dev`, dan `version` berasal dari `$app/env`.

## 5. Impor `#lib` dan rute server

`apps/web/package.json` buatan `sv` sudah memuat `imports` untuk `#lib` dan `#lib/*`. Tulis ekstensi `.js` untuk berkas `.ts`, dan `.svelte` untuk komponen:

```ts
import { loadReplay } from '#lib/server/published.js';
import Stage from '#lib/stage/Stage.svelte';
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

## 8. MCP tanpa sesi (DIUJI dengan klien resmi, dev dan preview)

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

## 9. Header Vercel

Isinya ada di [vercel.json](../../apps/web/vercel.json). Jangan menaruh `Content-Security-Policy` di sana. Ada risiko ia menimpa header ber-nonce dari Kit. Risiko ini dugaan, belum dibuktikan.

## 10. Svelte 5 sampai 5.63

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

## 11. Sumber dan kedalaman baca

| Sumber | Dibaca |
|---|---|
| [Migrasi Kit 3](https://svelte.dev/docs/kit/migrating-to-sveltekit-3), [variabel lingkungan](https://svelte.dev/docs/kit/environment-variables), [adapter Vercel](https://svelte.dev/docs/kit/adapter-vercel), [opsi plugin](https://svelte.dev/docs/kit/@sveltejs-kit-vite), [form actions](https://svelte.dev/docs/kit/form-actions), [state](https://svelte.dev/docs/kit/state-management), [page options](https://svelte.dev/docs/kit/page-options), [server-only](https://svelte.dev/docs/kit/server-only-modules) | Penuh |
| [load](https://svelte.dev/docs/kit/load), [hooks](https://svelte.dev/docs/kit/hooks), [routing](https://svelte.dev/docs/kit/routing), [advanced routing](https://svelte.dev/docs/kit/advanced-routing) | `load` hampir penuh, `hooks` hampir penuh, `routing` bagian `+server`, `advanced-routing` bagian Encoding |
| Svelte: [$state](https://svelte.dev/docs/svelte/$state), [$derived](https://svelte.dev/docs/svelte/$derived), [$effect](https://svelte.dev/docs/svelte/$effect), [$props](https://svelte.dev/docs/svelte/$props), [@attach](https://svelte.dev/docs/svelte/@attach), [context](https://svelte.dev/docs/svelte/context), [await](https://svelte.dev/docs/svelte/await-expressions) | Penuh |
| Changelog [Svelte](https://github.com/sveltejs/svelte/blob/main/packages/svelte/CHANGELOG.md) dan [Kit](https://github.com/sveltejs/kit/blob/main/packages/kit/CHANGELOG.md) | Hanya baris `feat` dan `breaking` sejak 5.57 dan 3.0 |
| Paket npm Kit 3.7.0, adapter 7.0.5, MCP SDK 1.32.3, AI Connect 0.1.27 | Berkas terkait saja |
| Vercel: [durasi](https://vercel.com/docs/functions/configuring-functions/duration), [versi Node](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [vercel.json](https://vercel.com/docs/project-configuration/vercel-json) | Bagian terkait |
| [README MCP SDK v1.x](https://github.com/modelcontextprotocol/typescript-sdk/tree/v1.x) | Bagian awal |

**NOT READ:** dokumentasi MCP SDK v2 dan spesifikasi 2026-07-28; halaman `kit/configuration` (404, isinya pindah ke `@sveltejs-kit-vite`); remote functions.
