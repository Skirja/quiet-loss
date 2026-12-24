import { defineConfig } from 'vitest/config';

// Packages and scripts only. SvelteKit must run from apps/web, so its tests have their own config.
export default defineConfig({
	test: {
		expect: { requireAssertions: true },
		environment: 'node',
		include: ['packages/*/test/**/*.test.ts', 'scripts/**/*.test.ts'],
		testTimeout: 60_000
	}
});
