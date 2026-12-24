import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { LOCAL_CONNECT_SOURCES } from '@tensorpass/aiconnect/local-connection';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

type KitOptions = NonNullable<Parameters<typeof sveltekit>[0]>;
type Directives = NonNullable<NonNullable<KitOptions['csp']>['directives']>;
type Source = NonNullable<Directives['connect-src']>[number];

// <aiconnect-chat> 0.1.27 adds two <style> elements without a nonce. These are their hashes, so
// the package version is pinned exactly and any change here shows up in the end-to-end test.
const CHAT_STYLES: Source[] = [
	'sha256-DcR+Smkcdskv0j4oo5Yk4NEFTV1vHWACL5F9Z/vwXCA=',
	'sha256-ZR5McFNaYwfknfU5PBHSxz3Lrpp7sC2QiFvKjl+5VQc='
];

export default defineConfig(({ mode }) => {
	// Vite does not put .env files on process.env while this file is evaluated.
	const env = loadEnv(mode, process.cwd(), 'PUBLIC_');
	const supabase = env.PUBLIC_SUPABASE_URL ? new URL(env.PUBLIC_SUPABASE_URL) : null;
	const realtime =
		supabase && `${supabase.protocol === 'https:' ? 'wss' : 'ws'}://${supabase.host}`;

	return {
		plugins: [
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: adapter({ regions: ['sin1'] }),
				csp: {
					mode: 'auto',
					directives: {
						'default-src': ['self'],
						'script-src': ['self'],
						'style-src': ['self', ...CHAT_STYLES],
						'style-src-attr': ['unsafe-inline'],
						'img-src': ['self', 'data:', 'blob:'],
						'font-src': ['self'],
						'connect-src': [
							'self',
							'https://openrouter.ai',
							'https://plan.tensorpass.app',
							...(supabase ? [supabase.origin as Source, realtime as Source] : []),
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
		server: { host: '127.0.0.1', port: 5173, strictPort: true },
		preview: { host: '127.0.0.1', port: 4173, strictPort: true },
		test: {
			expect: { requireAssertions: true },
			environment: 'node',
			include: ['src/**/*.test.ts', 'test/**/*.test.ts']
		}
	};
});
