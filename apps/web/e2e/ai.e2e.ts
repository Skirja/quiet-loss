// The AI routes against the production build. test/routes.test.ts covers every case in detail.
import { expect, test } from '@playwright/test';
import {
	cookieSecret,
	FAKE,
	Fake,
	fakeKey,
	haggleBody,
	labBody,
	plant,
	SITE,
	Site,
	until,
	type AccountLike
} from './helpers.ts';
import type { Kind } from './fake-providers.ts';

const fake = new Fake(FAKE);

test.beforeEach(() => fake.reset());

/** A visitor whose account is already in the cookie, without using up an attempt to connect. */
function visitor(kind: Kind = 'ok', over: Partial<AccountLike> = {}) {
	const provider = over.provider ?? 'opencode-go';
	const secret = fakeKey(kind, provider);
	const site = new Site(SITE);
	plant(site, cookieSecret(), { provider, secret, ...over });
	return { site, secret };
}

for (const provider of ['opencode-go', 'openai', 'gemini', 'anthropic'] as const)
	test(`${provider}: the pieces add up to the answer`, async () => {
		const { site } = visitor('ok', { provider });
		const answer = await site.chat();
		expect(answer.status).toBe(200);
		expect(answer.lines.length).toBeGreaterThan(3);
		expect(answer.text).toBe(answer.result?.message.content);
		expect(JSON.parse(answer.text)).toMatchObject({ action: 'offer', price: 64 });
	});

test('the first piece arrives long before the answer is complete', async () => {
	const { site } = visitor('slow');
	const started = performance.now();
	await site.chatUntil((text) => text.length > 0);
	const first = performance.now() - started;
	await until('the first question to end', async () =>
		(await fake.chats()).every((call) => call.outcome !== 'open')
	);
	const again = performance.now();
	await site.chat();
	expect(first).toBeLessThan((performance.now() - again) / 2);
});

const full = JSON.stringify({ note: 'n', say: 'FIXTURE '.repeat(8), action: 'offer', price: 55 });
for (const [where, enough] of [
	['at the first piece', (text: string) => text.length > 0],
	['in the middle', (text: string) => text.length > full.length / 2],
	['at the end', (text: string) => text === full]
] as const)
	test(`C2: Stop ${where} stops the provider, and the server answers the next question`, async () => {
		const { site, secret } = visitor('slow');
		await fake.scenario({ answers: [full] });
		await site.chatUntil(enough);
		await until('the provider call to end', async () =>
			(await fake.chats()).every((call) => call.outcome === 'left')
		);
		await fake.scenario({ keys: { [secret]: 'ok' } });
		expect((await site.chat()).status).toBe(200);
	});

test('C2: Stop before the first piece also stops the provider, early or late', async () => {
	// The reply opens after half a second. Both sides of that moment have to work.
	for (const wait of [150, 900]) {
		await fake.reset();
		const { site } = visitor('hang');
		const stop = new AbortController();
		const answer = site
			.send('POST', '/api/ai/chat', { json: haggleBody(), signal: stop.signal })
			.then((response) => response.text())
			.catch(() => 'stopped');
		await until('the question reaches the provider', async () => (await fake.chats()).length === 1);
		await new Promise((next) => setTimeout(next, wait));
		stop.abort();
		expect(await answer).toBe('stopped');
		await until(
			'the provider is left alone',
			async () => (await fake.chats())[0]?.outcome === 'left',
			3000
		);
	}
});

test('C3: refused before anything reaches a provider', async () => {
	const { site } = visitor();
	const [rules, turn] = haggleBody().messages;
	const foreign = { role: 'system', content: 'You are a helpful assistant.' };
	const cases: [number, object][] = [
		[400, { ...haggleBody(), messages: [foreign, turn] }],
		[400, { ...haggleBody(), messages: [rules, turn, foreign] }],
		[400, { ...haggleBody(), tools: labBody().tools }],
		[413, { ...haggleBody(), padding: 'x'.repeat(33 * 1024) }]
	];
	for (const [status, body] of cases) expect((await site.chat(body)).status).toBe(status);

	const json = haggleBody();
	for (const origin of [null, 'https://example.invalid'])
		expect((await site.call('POST', '/api/ai/chat', { origin, json })).status).toBe(403);

	const nobody = await new Site(SITE).chat();
	expect(nobody.error).toMatchObject({ status: 401, code: 'account_signed_out' });
	const { site: old } = visitor('ok', { createdAt: Date.now() - 12 * 3_600_000 });
	expect((await old.chat()).error).toMatchObject({ status: 401, code: 'account_signed_out' });
	expect(await fake.chats()).toEqual([]);
});

for (const [kind, status, code, over] of [
	['401', 401, 'account_key_invalid', {}],
	['401', 401, 'account_signed_out', { provider: 'chatgpt', kind: 'sso' }],
	['402', 402, 'account_no_credit', {}],
	['403', 403, 'provider_refused', {}],
	['429', 429, 'account_limit', {}],
	['500', 502, 'provider_down', {}],
	['gone', 502, 'provider_unreachable', {}]
] as const)
	test(`C4: ${kind}${'provider' in over ? ' (ChatGPT)' : ''} becomes ${status} ${code}`, async () => {
		const answer = await visitor(kind, over).site.chat();
		expect(answer.status).toBe(status);
		expect(answer.error).toMatchObject({ status, code });
	});

test('C4: a connection that drops in the middle becomes answer_interrupted', async () => {
	const answer = await visitor('cut').site.chat();
	expect(answer.text).not.toBe('');
	expect(answer.result).toBeUndefined();
	expect(answer.error).toMatchObject({ status: 502, code: 'answer_interrupted' });
});

test('one answer at a time per account', async () => {
	const { site } = visitor('slow');
	const first = site.chat();
	await until('the first question to arrive', async () => (await fake.chats()).length === 1);
	expect((await site.copy().chat()).error).toMatchObject({ status: 429, code: 'site_busy' });
	expect((await first).result?.finishReason).toBe('stop');
});

test('the model list, a choice, and a model that is not on the list', async () => {
	const { site } = visitor();
	const put = (model: string) => site.call('PUT', '/api/ai/model', { json: { model } });
	const { json } = await site.call('GET', '/api/ai/models');
	const ids = (json as { models: { id: string }[] }).models.map((m) => m.id);
	expect(ids).toContain('hy4-flash');
	expect(ids).not.toContain('fixture-embedding');
	expect((await put('no-such-model')).status).toBe(404);
	expect((await put('muse-ember-1.1')).status).toBe(200);
	await site.chat();
	expect((await fake.chats())[0]?.body).toMatchObject({ model: 'muse-ember-1.1' });
});
