// QL_FAKE_PROVIDERS may only ever point at this machine, and never on the hosted site.
import { afterEach, expect, test, vi } from 'vitest';

const FAKE = 'http://127.0.0.1:4199';
const REAL = 'https://opencode.ai/inference/go/v1/models?a=https://x.invalid/';

async function load(QL_FAKE_PROVIDERS: string, VERCEL = '') {
	vi.resetModules();
	vi.doMock('$app/env/private', () => ({ QL_FAKE_PROVIDERS, VERCEL }));
	return import('../src/lib/server/outbound.js');
}
afterEach(() => vi.unstubAllGlobals());

test('every provider host moves behind the fake server', async () => {
	const { outboundUrl } = await load(FAKE);
	expect(outboundUrl(REAL)).toBe(`${FAKE}/opencode.ai/inference/go/v1/models?a=https://x.invalid/`);
	expect(outboundUrl('https://auth.openai.com/api/accounts/authorize')).toBe(
		`${FAKE}/auth.openai.com/api/accounts/authorize`
	);
});

test.each([
	['on Vercel', FAKE, '1'],
	['nothing set', '', ''],
	['another host', 'http://192.168.1.4:4199', ''],
	['a name instead of the address', 'http://localhost:4199', ''],
	['a host that only starts like ours', 'http://127.0.0.1:4199.example.invalid', ''],
	['a host behind a user name', 'http://127.0.0.1:4199@example.invalid', ''],
	['a path', `${FAKE}/x`, ''],
	['a second line', `${FAKE}\nhttp://example.invalid`, ''],
	['https', 'https://127.0.0.1:4199', ''],
	['no port', 'http://127.0.0.1', '']
])('ignored: %s', async (_, value, vercel) => {
	const { outboundUrl, providerFetch } = await load(value, vercel);
	expect(outboundUrl(REAL)).toBe(REAL);
	// Nothing is sent: this stands in for the network.
	const network = vi.fn(() => Promise.resolve(new Response('')));
	vi.stubGlobal('fetch', network);
	await providerFetch(REAL, { method: 'POST' });
	expect(network).toHaveBeenCalledExactlyOnceWith(REAL, { method: 'POST' });
});
