// Accounts against the production build. test/routes.test.ts covers every case in detail; this
// proves that the same holds once Vite, SvelteKit and a real browser are in between.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import {
	cookieSecret,
	FAKE,
	Fake,
	fakeKey,
	plant,
	secretsIn,
	SERVER_LOG,
	SITE,
	Site
} from './helpers.ts';

const WEB = join(import.meta.dirname, '..');
const fake = new Fake(FAKE);
let site: Site;

test.beforeEach(async () => {
	await fake.reset();
	site = new Site(SITE);
});

const poll = async () => (await site.call('POST', '/api/accounts/opencode/poll')).json;

test('an API key connects, stays in a closed cookie, and disconnects', async () => {
	const reply = await site.connect('opencode-go', fakeKey('ok'));
	expect(reply.status).toBe(200);
	expect(reply.headers.getSetCookie().join()).toMatch(/^ql_account\.0=.*HttpOnly/i);
	expect(reply.headers.get('cache-control')).toBe('no-store');
	expect((await site.accounts()).account).toMatchObject({
		provider: 'opencode-go',
		kind: 'key',
		model: { id: 'hy4-flash' }
	});
	await site.call('DELETE', '/api/accounts');
	expect(site.jar.size).toBe(0);
	expect((await site.accounts()).account).toBeNull();
});

test('a key the provider refuses is not kept', async () => {
	const reply = await site.connect('opencode-go', fakeKey('401'));
	expect(reply.status).toBe(401);
	expect(reply.json).toMatchObject({ error: { status: 401, code: 'account_key_invalid' } });
	expect(site.jar.size).toBe(0);
});

test('C3: another origin, a changed cookie and an old cookie are refused', async () => {
	for (const origin of [null, 'https://example.invalid', 'http://localhost:4173']) {
		expect((await site.call('DELETE', '/api/accounts', { origin })).status).toBe(403);
		const json = { provider: 'openai', key: fakeKey('ok') };
		expect((await site.call('POST', '/api/accounts/key', { origin, json })).status).toBe(403);
	}
	expect(await fake.log()).toEqual([]);

	const secret = fakeKey('ok');
	plant(site, cookieSecret(), { provider: 'openai', secret });
	expect((await site.accounts()).account?.provider).toBe('openai');
	const good = site.jar.get('ql_account.0') ?? '';
	site.jar.set(
		'ql_account.0',
		`${good.slice(0, 40)}${good[40] === 'A' ? 'B' : 'A'}${good.slice(41)}`
	);
	expect((await site.accounts()).account).toBeNull();
	plant(site, cookieSecret(), {
		provider: 'openai',
		secret,
		createdAt: Date.now() - 12 * 3_600_000
	});
	expect((await site.accounts()).account).toBeNull();
});

test('C7: OpenCode sign-in, slow_down, one refresh for two requests, and revoke', async () => {
	await fake.scenario({ device: ['pending', 'slow_down', 'ok'], expiresIn: 2 });
	const start = await site.call('POST', '/api/accounts/opencode/start');
	expect(start.json).toMatchObject({ userCode: 'FAKE-CODE', interval: 5 });
	expect((start.json as { url: string }).url).toMatch(/^https:\/\/opencode\.ai\/console\//);
	expect(await poll()).toEqual({ status: 'pending', interval: 5 });
	expect(await poll()).toEqual({ status: 'pending', interval: 10 });
	expect(await poll()).toMatchObject({ status: 'done', account: { kind: 'sso' } });

	// A token that lives 2 seconds is renewed in its last second.
	await fake.scenario({ expiresIn: 3600, refreshDelayMs: 150 });
	await new Promise((done) => setTimeout(done, 1300));
	const tab = site.copy();
	const [one, two] = await Promise.all([site.accounts(), tab.call('GET', '/api/ai/models')]);
	expect(one.account?.provider).toBe('opencode-go');
	expect(two.status).toBe(200);
	const grants = (await fake.calls('/auth/device/token')).map(
		(call) => (call.body as { grant_type: string }).grant_type
	);
	expect(grants.filter((grant) => grant === 'refresh_token')).toHaveLength(1);

	await site.call('DELETE', '/api/accounts');
	expect(await fake.calls('/auth/oauth/revoke')).toHaveLength(1);
});

for (const [name, scenario, status] of [
	['the visitor says no', { device: ['denied'] }, 'denied'],
	['the code runs out', { device: ['expired'] }, 'expired'],
	['there is no Go plan', { plan: false }, 'no_plan']
] as const)
	test(`C7: ${name}`, async () => {
		await fake.scenario({
			...scenario,
			device: 'device' in scenario ? [...scenario.device] : ['ok']
		});
		await site.call('POST', '/api/accounts/opencode/start');
		expect(await poll()).toEqual({ status });
		expect(site.jar.size).toBe(0);
	});

test('C8: ChatGPT sign-in on this computer, in a real browser', async ({ page, context }) => {
	await page.goto('/api/accounts/chatgpt/start?back=/market');
	// The page reads the answer once and takes it out of the address.
	await expect(page.getByRole('heading', { name: 'Your AI is connected' })).toBeVisible();
	await expect(page).toHaveURL(`${SITE}/market`);
	const cookies = await context.cookies();
	const account = cookies.find((cookie) => cookie.name === 'ql_account.0');
	expect(account).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
	expect(await page.evaluate(() => document.cookie)).toBe('');
	const reply = await page.request.get('/api/accounts');
	expect(await reply.json()).toMatchObject({
		account: { provider: 'chatgpt', kind: 'sso' },
		ways: { chatgpt: 'local' }
	});
});

test('C8: a ChatGPT sign-in with a wrong state is refused', async ({ page }) => {
	await fake.scenario({ chatgpt: { state: 'someone-elses-state' } });
	await page.goto('/api/accounts/chatgpt/start?back=/market');
	await expect(page.getByRole('alert')).toContainText("The ChatGPT sign-in didn't finish.");
	await expect(page).toHaveURL(`${SITE}/market`);
	expect(await fake.calls('/oauth/token')).toEqual([]);
});

function* files(folder: string): Generator<string> {
	if (!existsSync(folder)) return;
	for (const entry of readdirSync(folder, { withFileTypes: true })) {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) yield* files(path);
		else if (entry.isFile()) yield path;
	}
}

test('C5: a key is in no reply, no page, no server log and no build output', async ({
	page,
	context
}) => {
	const key = fakeKey('ok', 'very-recognisable');
	await site.connect('opencode-go', key);
	await site.accounts();
	await site.call('GET', '/api/ai/models');
	expect((await site.chat()).status).toBe(200);
	await fake.scenario({ keys: { [key]: '401' } });
	await site.chat(); // The fake quotes the key in this error, as a careless provider might.

	await context.addCookies(
		[...site.jar].map(([name, value]) => ({ name, value, url: SITE, httpOnly: true }))
	);
	for (const path of ['/', '/talk-down', '/market', '/market/room', '/lab']) {
		await site.call('GET', path);
		await page.goto(path);
		site.transcript.push(await page.content());
	}
	site.transcript.push(
		await page.evaluate(() => JSON.stringify([document.cookie, { ...localStorage }]))
	);

	const received = JSON.stringify(await fake.log());
	expect(received).toContain(key); // So the searches below look for the right text.
	const secrets = [...secretsIn(received), cookieSecret()];
	const log = readFileSync(join(WEB, SERVER_LOG), 'utf8');
	expect(log).toContain('"ai":"opencode-go"');
	const said = site.transcript.join('\n');
	for (const secret of secrets) {
		expect(said).not.toContain(secret);
		expect(log).not.toContain(secret);
	}
	expect(log).not.toMatch(/FIXTURE|teapot/);

	let searched = 0;
	for (const folder of ['.svelte-kit/output', '.vercel/output'])
		for (const path of files(join(WEB, folder))) {
			const text = readFileSync(path, 'latin1');
			searched++;
			const found = [...secrets, 'fake-ok-', 'startFakeProviders'].filter((s) => text.includes(s));
			expect(found, path).toEqual([]);
		}
	expect(searched).toBeGreaterThan(20);
});
