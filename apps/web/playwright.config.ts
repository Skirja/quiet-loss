import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { FAKE, SERVER_LOG, SITE } from './e2e/helpers.ts';

// scripts/verify.ts builds first. Building here too would test a different build than the one it
// scanned for secrets.
if (!existsSync(join(import.meta.dirname, '.svelte-kit/output/server/manifest.js')))
	throw new Error('There is no production build to test. Run "pnpm --filter web build" first.');

// The log lives next to outputDir, not in it: Playwright empties that folder when it starts.
mkdirSync(join(import.meta.dirname, 'test-results'), { recursive: true });

const secret = () => randomBytes(32).toString('hex');
// Playwright reads this file again in every worker, which inherits this variable. The tests need
// the same secret as the server to make an expired cookie.
process.env.QL_E2E_COOKIE_SECRET ??= secret();

// verify.ts sets this when the local Supabase answers. Its values come from apps/web/.env.local.
const withSupabase = process.env.QL_SUPABASE === '1';

/** Tests that never open a page. Once is enough. */
const API_TESTS = /[\\/](accounts|ai)\.e2e\.ts$/;

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	outputDir: 'test-results/artifacts',
	reporter: 'list',
	// One preview server, one fake server with one memory.
	workers: 1,
	fullyParallel: false,
	use: { baseURL: SITE, browserName: 'chromium', trace: 'retain-on-failure' },
	projects: [
		{ name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
		{
			name: 'phone',
			testIgnore: API_TESTS,
			use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
		}
	],
	webServer: [
		{
			command: 'node e2e/fake-providers.ts',
			url: `${FAKE}/__health`,
			reuseExistingServer: false
		},
		{
			// Host and port come from vite.config.ts. The log is searched for keys afterwards.
			command: `pnpm exec vite preview > ${SERVER_LOG} 2>&1`,
			url: SITE,
			reuseExistingServer: false,
			env: {
				ACCOUNT_COOKIE_SECRET: process.env.QL_E2E_COOKIE_SECRET,
				// New for every run, so the hourly limits in a local database start from zero.
				RATE_LIMIT_SECRET: secret(),
				CRON_SECRET: secret(),
				QL_FAKE_PROVIDERS: FAKE,
				CHATGPT_HOSTED_APPROVED: 'false',
				OPENAI_SIWC_CLIENT_ID: '',
				OPENAI_SIWC_CLIENT_SECRET: '',
				VERCEL: '',
				// An empty value wins over .env.local.
				...(withSupabase
					? {}
					: {
							SUPABASE_URL: '',
							SUPABASE_SECRET_KEY: '',
							PUBLIC_SUPABASE_URL: '',
							PUBLIC_SUPABASE_PUBLISHABLE_KEY: ''
						})
			}
		}
	]
});
