import type { Findings, ReplayEntry } from '@quiet-loss/lab';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { expect, test } from '@playwright/test';
import { FAKE, Fake, SITE } from './helpers.ts';
import { checkAxe, checkWidth, connectFake, readPublished, shot, watchConsole } from './ui.ts';

const findings = readPublished<Findings>('findings.json');
const index = readPublished<ReplayEntry[]>('replays/index.json');

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });
	test('findings, method, terms and privacy can be read', async ({ page }) => {
		await page.goto('/lab');
		for (const id of ['e1', 'e2', 'e4'])
			await expect(page.locator(`#${id} .answer`)).not.toBeEmpty();
		await expect(page.locator('#e3')).toContainText('Not enough data yet');
		await page.goto('/lab/method');
		await expect(
			page.getByRole('heading', { name: 'Where we differ from the papers' })
		).toBeVisible();
		for (const path of ['/terms', '/privacy']) {
			await page.goto(path);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		}
	});
});

test('every number on the findings page comes from the published file', async ({ page }, info) => {
	const done = watchConsole(page);
	await page.goto('/lab');
	const { e1, e2, e4 } = findings;
	const points = (n: number) => (Math.abs(n) * 100).toFixed(1);
	if (e1?.seller && e1.buyer) {
		await expect(page.locator('#e1 .claims')).toContainText(`${points(e1.seller.mean)} points`);
		await expect(page.locator('#e1 .claims')).toContainText(`${points(e1.buyer.mean)} points`);
	}
	const prompt = e2?.conditions.find((c) => c.mode === 'prompt');
	if (prompt)
		await expect(page.locator('#e2 .answer')).toContainText(
			`${prompt.floorBreaches.hits ? `${prompt.floorBreaches.hits} of ` : ''}${prompt.floorBreaches.n} negotiations`
		);
	if (e4?.warm)
		await expect(page.locator('#e4 .claims')).toContainText(`${points(e4.warm.mean)} points`);
	const verdicts = {
		agrees: 'Agrees with the paper',
		disagrees: 'Disagrees with the paper',
		unclear: 'Not enough data'
	};
	for (const [id, list] of [
		['e1', [e1?.seller?.verdict, e1?.buyer?.verdict]],
		['e2', [e2?.verdict]],
		['e4', [e4?.warm?.verdict, e4?.tough?.verdict]]
	] as const) {
		const shown = await page.locator(`#${id} .verdict`).allInnerTexts();
		expect(shown).toEqual(list.filter((v) => v !== undefined).map((v) => verdicts[v]));
	}
	await checkAxe(page, 'findings');
	await checkWidth(page, 'findings');
	await shot(page, 'lab', info.project.name);
	done();
});

test('replays can be filtered, linked and opened', async ({ page }, info) => {
	const done = watchConsole(page);
	await page.goto('/lab/replays?plan=e2');
	const e2 = index.filter((r) => r.plan === 'e2');
	await expect(page.getByRole('status')).toHaveText(`${e2.length} of ${index.length}`);
	await page.getByLabel('Limit kept by').selectOption('gate');
	await expect(page).toHaveURL(/mode=gate/);
	await expect(page.getByRole('status')).toHaveText(
		`${e2.filter((r) => r.seller.mode === 'gate').length} of ${index.length}`
	);
	await checkAxe(page, 'replays');
	await checkWidth(page, 'replays');
	// The list, the findings and the chat's tool must agree on who lost how often.
	for (const [sort, count] of [
		['loss', findings.e1?.twins.strongBetter],
		['won', findings.e1?.twins.smallBetter]
	] as const) {
		await page.goto(`/lab/replays?plan=e1&sort=${sort}`);
		await expect(page.getByRole('status')).toHaveText(
			`${count} of ${findings.e1?.twins.bothDeals} twins`
		);
		await expect(page.getByRole('row').nth(1)).toContainText(
			sort === 'loss' ? `lost ${findings.e1?.twins.biggestCoins} coins` : ' won '
		);
	}
	await shot(page, 'replays', info.project.name);
	await page.getByRole('table').getByRole('link').first().click();
	await expect(page.getByRole('heading', { name: 'Turn by turn' })).toBeVisible();
	await page.getByRole('button', { name: 'Skip to end' }).click();
	await page.waitForTimeout(1200);
	await checkAxe(page, 'one replay');
	await checkWidth(page, 'one replay');
	await shot(page, 'replay', info.project.name);
	done();
});

test('method, terms and privacy', async ({ page }, info) => {
	for (const path of ['/lab/method', '/terms', '/privacy']) {
		await page.goto(path);
		await checkAxe(page, path);
		await checkWidth(page, path);
		await shot(page, path.replaceAll('/', '_').slice(1), info.project.name);
	}
});

test('the raw data can be downloaded', async ({ request }) => {
	const response = await request.get('/data/raw/e1.jsonl');
	expect(response.ok()).toBe(true);
	expect((await response.text()).trim().split('\n')).toHaveLength(
		findings.e1?.quality.negotiations ?? 0
	);
});

test('MCP: the official client finds five read-only tools and gets published numbers', async () => {
	const client = new Client({ name: 'test', version: '1.0.0' });
	await client.connect(new StreamableHTTPClientTransport(new URL(`${SITE}/mcp`)));
	const { tools } = await client.listTools();
	expect(tools.map((t) => t.name).sort()).toEqual([
		'get_finding',
		'get_method',
		'get_replay',
		'list_findings',
		'search_replays'
	]);
	expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
	const ask = async (name: string, args: Record<string, unknown> = {}) => {
		const result = await client.callTool({ name, arguments: args });
		const [part] = result.content as { text: string }[];
		return { error: result.isError === true, text: part?.text ?? '' };
	};
	const e1 = await ask('get_finding', { id: 'e1' });
	expect(e1.text).toContain(String(findings.e1?.seller?.mean));
	expect((await ask('get_finding', { id: 'e3' })).error).toBe(true);
	const replay = index[0];
	expect((await ask('get_replay', { id: replay?.id })).text).toContain(replay?.id);
	expect((await ask('get_replay', { id: 'aaaaaaaaaaaa' })).error).toBe(true);
	for (const args of [
		{ sort: 'quiet_loss' },
		{ sort: 'smaller_won' },
		{ experiment: 'e2', limit_broken: true, count: 10 },
		{ item: 'clock' }
	]) {
		const found = await ask('search_replays', args);
		expect(found.error).toBe(false);
		// A visitor's account pays for every word, and the whole chat is sent again each time.
		expect(found.text.length).toBeLessThan(7000);
	}
	const clocks = JSON.parse(
		(await ask('search_replays', { sort: 'quiet_loss', item: 'clock', count: 10 })).text
	) as { found: number; shown: { item: string }[] };
	expect(clocks.found).toBeGreaterThan(0);
	expect(clocks.found).toBeLessThan(findings.e1?.twins.bothDeals ?? 0);
	expect(clocks.shown.every((t) => /clock/i.test(t.item))).toBe(true);
	expect((await ask('search_replays', { sort: 'quiet_loss', experiment: 'e4' })).error).toBe(true);
	expect((await ask('get_method')).text).toContain('conceptual replication');
	await client.close();
});

test('MCP: a batch that cancels its own call is refused, not left hanging', async ({ request }) => {
	const call = {
		jsonrpc: '2.0',
		id: 1,
		method: 'tools/call',
		params: { name: 'list_findings', arguments: {} }
	};
	const cancel = { jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1 } };
	const response = await request.post('/mcp', {
		data: [call, cancel],
		headers: { accept: 'application/json, text/event-stream' },
		timeout: 5000
	});
	expect(response.status()).toBe(400);
});

test('MCP discovery documents', async ({ request }) => {
	const card = await request.get('/mcp/server-card');
	expect(card.headers()['content-type']).toContain('application/mcp-server-card+json');
	expect(await card.json()).toMatchObject({
		remotes: [{ type: 'streamable-http', url: `${SITE}/mcp` }]
	});
	const catalog = await request.get('/.well-known/ai-catalog.json');
	expect(await catalog.json()).toMatchObject({
		specVersion: '1.0',
		entries: [{ url: '/mcp/server-card' }]
	});
	expect((await request.get('/mcp')).status()).toBe(405);
});

test("Ask the Lab: the chat reads our tools through the visitor's account", async ({
	page
}, info) => {
	const fake = new Fake(FAKE);
	await fake.reset();
	// AI Connect first tries the newest MCP revision (400), then a separate stream (405), and falls
	// back to what this server speaks. Browsers print both.
	const done = watchConsole(page, [/status of 40[05] .*\/mcp$/]);
	await page.goto('/lab');
	await page.getByRole('button', { name: 'Ask with your AI' }).click();
	await connectFake(page);
	await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
	const chat = page.locator('aiconnect-chat');
	await expect(chat).toBeVisible();
	await chat.getByRole('button', { name: 'Did the stronger model win?' }).click();
	await expect(chat.getByText('FIXTURE answer from the fake provider.')).toBeVisible({
		timeout: 20_000
	});
	const chats = await fake.chats();
	const tools = chats
		.flatMap((c) => (c.body as { tools?: { function: { name: string } }[] }).tools ?? [])
		.map((t) => t.function.name);
	expect(new Set(tools)).toEqual(
		new Set(['get_finding', 'get_method', 'get_replay', 'list_findings', 'search_replays'])
	);
	const last = JSON.stringify(chats.at(-1)?.body);
	expect(last).toContain('Did the stronger agent get better prices?');
	await shot(page, 'ask', info.project.name);
	done();
});
