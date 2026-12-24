// Two people, two browsers, one local Supabase. Skipped when it is not running.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { FAKE, Fake } from './helpers.ts';
import { checkAxe, checkWidth, connectFake, readPublished, shot } from './ui.ts';
import type { StimulusSet } from '@quiet-loss/lab';

test.skip(process.env.QL_SUPABASE !== '1', 'local Supabase is not running');
const fake = new Fake(FAKE);
test.beforeEach(() => fake.reset());
test.setTimeout(120_000);

async function openRoom(browser: Browser, viewport: { width: number; height: number }) {
	const [a, b] = await Promise.all([
		browser.newContext({ viewport }),
		browser.newContext({ viewport })
	]);
	const [host, guest] = await Promise.all([a.newPage(), b.newPage()]);
	await host.goto('/market/room');
	await host.getByLabel('What?').selectOption('shy-lamp');
	await host.getByText('Sell', { exact: true }).click();
	await host.getByRole('button', { name: 'Open a stall' }).click();
	const link = await host.getByLabel('Send this link to one person').inputValue();
	return { a, b, host, guest, link, close: () => Promise.all([a.close(), b.close()]) };
}

async function seal(page: Page, limit: string): Promise<string> {
	await page.getByLabel('Your limit in coins').fill(limit);
	await page.getByRole('button', { name: 'Seal my limit' }).click();
	const key = await connectFake(page);
	await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
	return key;
}

test('from the invite to two open limits', async ({ browser, viewport }, info) => {
	const { host, guest, link, close } = await openRoom(
		browser,
		viewport ?? { width: 1440, height: 900 }
	);
	await checkAxe(host, 'invite');
	await shot(host, 'room-invite', info.project.name);
	// The code sits behind the #, so it never reaches a server log.
	expect(new URL(link).hash).toMatch(/^#[a-f0-9]{32}$/);
	await guest.goto(link);
	await expect(
		guest.getByText('The other person sees everything your AI says out loud.')
	).toBeVisible();
	await checkAxe(guest, 'before joining');
	await guest.getByRole('button', { name: 'Come in' }).click();
	await expect(host.getByRole('button', { name: 'Seal my limit' })).toBeVisible({
		timeout: 10_000
	});

	const sent: string[] = [];
	for (const page of [host, guest])
		page.on('request', (r) => r.url().includes('/api/rooms') && sent.push(r.postData() ?? ''));
	await seal(host, '31');
	await seal(guest, '67');
	for (const page of [host, guest])
		await expect(page.getByRole('heading', { name: /Shake on/ })).toBeVisible({ timeout: 60_000 });
	expect(sent.join('\n')).not.toMatch(/\b(31|67)\b(?=[^a-f0-9"]*"(limit|cap|floor))/);
	expect(sent.join('\n')).not.toContain('"limit"');
	await checkAxe(host, 'tentative deal');
	await checkWidth(host, 'tentative deal');
	await shot(host, 'room-tentative', info.project.name);

	await host.getByRole('button', { name: 'Shake on it' }).click();
	await expect(host.getByText('You shook on it. Waiting for them.')).toBeVisible();
	await expect(guest.getByText('They have already shaken on it.')).toBeVisible({ timeout: 10_000 });
	await guest.getByRole('button', { name: 'Shake on it' }).click();
	await host.getByRole('button', { name: 'Open my limit' }).click();
	await expect(host.getByText('Yours is ready.')).toBeVisible();
	expect(await guest.content()).not.toContain('theirs was');
	await guest.getByRole('button', { name: 'Open my limit' }).click();
	await expect(guest.getByText('Your limit was 67, theirs was 31.')).toBeVisible();
	await expect(host.getByText('Your limit was 31, theirs was 67.')).toBeVisible({
		timeout: 10_000
	});
	await shot(guest, 'room-revealed', info.project.name);
	await close();
});

test('a third person, a wrong link and a reload', async ({ browser }) => {
	const { host, guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	await guest.goto(link);
	await guest.getByRole('button', { name: 'Come in' }).click();
	await expect(guest.getByRole('button', { name: 'Seal my limit' })).toBeVisible();
	const third = await (await browser.newContext()).newPage();
	await third.goto(link);
	await third.getByRole('button', { name: 'Come in' }).click();
	await expect(third.getByRole('heading', { name: 'This stall is closed.' })).toBeVisible();
	await expect(third.getByText('Two people are already inside.')).toBeVisible();
	await third.goto('about:blank');
	await third.goto(link.replace(/#.*/, `#${'0'.repeat(32)}`));
	await third.getByRole('button', { name: 'Come in' }).click();
	await expect(third.getByRole('heading', { name: 'This stall is closed.' })).toBeVisible();
	await guest.reload();
	await expect(guest.getByRole('button', { name: 'Seal my limit' })).toBeVisible();
	await host.reload();
	await expect(host.getByRole('button', { name: 'Seal my limit' })).toBeVisible();
	await third.context().close();
	await close();
});

test('with Realtime dead the room still moves, by asking every few seconds', async ({
	browser
}) => {
	const { a, b, host, guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	for (const context of [a, b]) await context.routeWebSocket(/realtime/, (ws) => void ws.close());
	await host.reload();
	await guest.goto(link);
	await guest.getByRole('button', { name: 'Come in' }).click();
	await expect(host.getByRole('button', { name: 'Seal my limit' })).toBeVisible({
		timeout: 10_000
	});
	await seal(host, '31');
	await seal(guest, '67');
	for (const page of [host, guest])
		await expect(page.getByRole('heading', { name: /Shake on/ })).toBeVisible({ timeout: 90_000 });
	await guest.getByRole('button', { name: 'No deal' }).click();
	await expect(guest.getByText('You turned the deal down.')).toBeVisible();
	await expect(host.getByText('They turned the deal down.')).toBeVisible({ timeout: 10_000 });
	await close();
});

test('the bell rings: with Realtime alive the other side knows within two seconds', async ({
	browser
}) => {
	const { host, guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	await host.waitForTimeout(3000);
	await guest.goto(link);
	const seen = host.getByRole('button', { name: 'Seal my limit' });
	await guest.getByRole('button', { name: 'Come in' }).click();
	const start = Date.now();
	await expect(seen).toBeVisible({ timeout: 10_000 });
	expect(Date.now() - start).toBeLessThan(2000);
	await close();
});

test('stopping, and a connection that drops', async ({ browser }) => {
	const { a, host, guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	await guest.goto(link);
	await guest.getByRole('button', { name: 'Come in' }).click();
	await expect(host.getByRole('button', { name: 'Seal my limit' })).toBeVisible({
		timeout: 10_000
	});
	const hostKey = await seal(host, '31');
	await fake.scenario({ keys: { [hostKey]: 'hang' } });
	await seal(guest, '67');
	await expect(host.getByText(/Your AI is thinking, \d+ seconds left/)).toBeVisible({
		timeout: 10_000
	});
	await a.setOffline(true);
	await expect(host.getByText('The connection dropped. Trying again…')).toBeVisible({
		timeout: 15_000
	});
	await a.setOffline(false);
	await expect(host.getByText('The connection dropped. Trying again…')).toBeHidden({
		timeout: 15_000
	});
	await guest.getByRole('checkbox', { name: 'Hide their words' }).check();
	await guest.getByRole('button', { name: 'Stop' }).click();
	await expect(guest.getByText('You stopped the haggling.')).toBeVisible();
	await expect(host.getByText('They left. No deal was made.')).toBeVisible({ timeout: 10_000 });
	await close();
});

test('five answers can be shared once and deleted again', async ({ page }) => {
	const { stimuli } = readPublished<StimulusSet>('stimuli.json');
	expect(stimuli.length).toBeGreaterThan(0);
	await page.goto('/blind-stall');
	await page.getByRole('button', { name: 'Start' }).click();
	for (let i = 0; i < 5; i++) {
		await page.getByRole('button', { name: 'Watch the deal' }).click();
		await page.getByRole('button', { name: 'Skip to end' }).click();
		await page.getByRole('button', { name: 'Judge this deal' }).click();
		await page.keyboard.press('4');
		await page.keyboard.press('s');
		await page.getByText('Guessing', { exact: true }).click();
		await page
			.getByRole('button', { name: i === 4 ? 'Lift the curtain' : 'Next', exact: true })
			.click();
	}
	await page.getByRole('button', { name: 'Reveal all' }).click();
	await page.getByRole('checkbox').check();
	const sent = page.waitForRequest((r) => r.url().endsWith('/api/trials'));
	await page.getByRole('button', { name: 'Send' }).click();
	const body = (await sent).postDataJSON() as Record<string, unknown>;
	expect(Object.keys(body).sort()).toEqual(['answers', 'round', 'secret', 'session', 'version']);
	await expect(page.getByText('Added.')).toBeVisible();
	const summary = (await (await page.request.get('/api/trials/summary')).json()) as {
		people: number;
		needed: number;
		summary: unknown;
	};
	expect(summary).toMatchObject({ needed: 80, summary: null });
	// Still possible in the next round, after closing the tab, and from the privacy page.
	await page.getByRole('button', { name: 'Play five more' }).click();
	await page.evaluate(() => sessionStorage.clear());
	await page.goto('/blind-stall');
	await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Delete my answers' })).toBeVisible();
	await page.goto('/privacy');
	await page.getByRole('button', { name: 'Delete my answers' }).click();
	await expect(page.getByText('Your answers are deleted.')).toBeVisible();
	const { session, shared } = await page.evaluate(
		() =>
			JSON.parse(localStorage.getItem('ql:experiment') ?? '{}') as {
				session: string;
				shared: number[];
			}
	);
	expect(shared).toEqual([]);
	const again = await page.request.delete(`/api/trials/${session}`, {
		headers: { origin: new URL(page.url()).origin, 'x-delete-secret': String(body.secret) }
	});
	expect(await again.json()).toEqual({ deleted: 0 });
});

test('a whole link pasted over half a link opens the room', async ({ browser }) => {
	const { guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	await guest.goto(link.slice(0, -5));
	await expect(guest.getByRole('heading', { name: 'This link is incomplete' })).toBeVisible();
	// Only the part after the # changes, so nothing loads by itself.
	await guest.evaluate((to) => location.assign(to), link);
	await expect(guest.getByRole('button', { name: 'Come in' })).toBeVisible();
	await close();
});

test('Continue after changing the account does not seal a limit by itself', async ({ browser }) => {
	const { host, guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	await guest.goto(link);
	await guest.getByRole('button', { name: 'Come in' }).click();
	await guest.getByLabel('Your limit in coins').fill('60');
	await guest.getByRole('button', { name: 'Seal my limit' }).click();
	await connectFake(guest);
	await guest.getByRole('button', { name: 'Close', exact: true }).click();
	await guest.getByLabel('Your limit in coins').fill('55');
	await guest.getByRole('button', { name: 'Change or disconnect' }).click();
	await guest.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
	await expect(guest.getByRole('dialog')).toHaveCount(0);
	await expect(guest.getByLabel('Your limit in coins')).toHaveValue('55');
	await guest.getByRole('button', { name: 'Seal my limit' }).click();
	await expect(guest.getByText('You sealed 55 coins.')).toBeVisible();
	await expect(host.getByRole('button', { name: 'Seal my limit' })).toBeVisible();
	await close();
});

test('an account that dies in the middle of a game can be connected again', async ({ browser }) => {
	const { host, guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	await guest.goto(link);
	await guest.getByRole('button', { name: 'Come in' }).click();
	const key = await seal(host, '31');
	await fake.scenario({ keys: { [key]: '401' } });
	await seal(guest, '67');
	await expect(host.getByRole('alert')).toContainText("didn't accept the key", { timeout: 15_000 });
	await host.getByRole('button', { name: 'Connect your AI' }).click();
	await connectFake(host);
	await host.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
	for (const page of [host, guest])
		await expect(page.getByRole('heading', { name: /Shake on/ })).toBeVisible({ timeout: 60_000 });
	await close();
});

test('two copies of one message, and two writers at once, count once', async ({ request }) => {
	const { createHash, randomBytes } = await import('node:crypto');
	const sha = (text: string) => createHash('sha256').update(text).digest('hex');
	const code = randomBytes(16).toString('hex');
	const id = sha(`room|${code}`).slice(0, 32);
	const headers = (token = '') => ({
		origin: 'http://127.0.0.1:4173',
		...(token ? { 'x-room-token': token } : {})
	});
	const guestToken = (n: number) => String(n).repeat(48);
	const act = (token: string, message: object) =>
		request.post(`/api/rooms/${id}/act`, {
			headers: headers(token),
			data: { version: 0, message }
		});
	const made = await request.post('/api/rooms', {
		headers: headers(),
		data: { id, joinHash: sha(`join|${code}`), item: 'shy-lamp', side: 'seller' }
	});
	const { token: host } = (await made.json()) as { token: string };
	const joins = await Promise.all(
		[1, 2, 3].map((n) =>
			act('', { type: 'join', codeHash: sha(`join|${code}`), tokenHash: sha(guestToken(n)) })
		)
	);
	expect(joins.map((r) => r.status()).sort()).toEqual([200, 409, 409]);
	const guest = guestToken(joins.findIndex((r) => r.ok()) + 1);
	// Both seal in the same moment: neither may overwrite the other.
	const seals = await Promise.all(
		[host, guest].map((token) => act(token, { type: 'seal', seal: sha(token), agent: 'x' }))
	);
	expect(seals.map((r) => r.status())).toEqual([200, 200]);
	const move = { type: 'move', n: 1, move: { say: 'Sixty.', action: 'offer', price: 60 } };
	const moves = await Promise.all([1, 2, 3, 4].map(() => act(host, move)));
	expect(moves.filter((r) => r.ok())).toHaveLength(1);
	const seen = (await (
		await request.get(`/api/rooms/${id}`, { headers: headers(guest) })
	).json()) as { view: { turns: unknown[] } };
	expect(seen.view.turns).toHaveLength(1);
	expect(
		(await request.get(`/api/rooms/${id}`, { headers: headers('f'.repeat(48)) })).status()
	).toBe(403);
	expect((await act(guest, { type: 'reveal', limit: 5, nonce: 'a'.repeat(32) })).status()).toBe(
		409
	);
});

test('C5: no key, limit or address is in the database', async ({ browser }) => {
	const { readFileSync } = await import('node:fs');
	const { parseEnv } = await import('node:util');
	const env = parseEnv(readFileSync(new URL('../.env.local', import.meta.url), 'utf8'));
	const { host, guest, link, close } = await openRoom(browser, { width: 1000, height: 800 });
	await guest.goto(link);
	await guest.getByRole('button', { name: 'Come in' }).click();
	await expect(host.getByRole('button', { name: 'Seal my limit' })).toBeVisible({
		timeout: 10_000
	});
	const key = await seal(host, '37');
	await expect(host.getByRole('heading', { name: 'Your limit is sealed' })).toBeVisible();
	const tables = await Promise.all(
		['rooms', 'rate_limits', 'trials'].map(async (table) => {
			const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?select=*`, {
				headers: { apikey: env.SUPABASE_SECRET_KEY ?? '' }
			});
			expect(response.ok, table).toBe(true);
			return response.text();
		})
	);
	const all = tables.join('\n');
	expect(all).toContain('OpenCode Go');
	for (const secret of [key, 'fake-ok-', '127.0.0.1', new URL(link).hash.slice(1)])
		expect(all).not.toContain(secret);
	expect(all).not.toMatch(/"limit"\s*:\s*37/);
	await guest.getByRole('button', { name: 'Seal my limit' }).waitFor();
	await close();
});
