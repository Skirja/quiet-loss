import { expect, test } from 'vitest';
import { checkAccount, defaultModel, parseModels, readAllowance } from '../src/index.ts';
import { fakeFetch } from './fake.ts';

const go = {
	data: [
		{
			id: 'hy4-flash',
			name: 'Hy4.1 flash',
			type: 'chat',
			capabilities: {
				reasoning: { supported: true, effort: ['none', 'high'] },
				structured_output: true
			},
			cost: { text: { input: { price: 0.07, cache: { read: 0.003 } }, output: { price: 0.281 } } },
			go: { monthly_usage: { go: 100 } }
		},
		{
			id: 'kimi-k3.2-flash',
			name: 'Kimi',
			type: 'chat',
			capabilities: { reasoning: { supported: true, effort: ['high', 'low', 'max'] } },
			cost: {
				text: { input: { price: 0.3, cache: { read: 0.006, write: 0.3 } }, output: { price: 1.2 } }
			}
		},
		{ id: 'some-embedding', type: 'embedding' }
	]
};

test('the Go list keeps chat models, prices and the lowest effort', () => {
	const models = parseModels('opencode-go', go);
	expect(models.map((m) => m.id)).toEqual(['hy4-flash', 'kimi-k3.2-flash']);
	expect(models[0]).toMatchObject({
		effort: 'none',
		thinks: false,
		json: true,
		price: { input: 0.07, cacheRead: 0.003, cacheWrite: null, output: 0.281 },
		monthlyUsd: 100
	});
	expect(models[1]).toMatchObject({
		effort: 'low',
		thinks: true,
		json: null,
		price: { cacheWrite: 0.3 }
	});
	expect(defaultModel('opencode-go', models)?.id).toBe('hy4-flash');
});

test('other lists are filtered to models that can chat', () => {
	expect(
		parseModels('chatgpt', {
			models: [
				{ slug: 'a', display_name: 'A', visibility: 'list' },
				{ slug: 'b', visibility: 'hide' }
			]
		})
	).toHaveLength(1);
	expect(
		parseModels('openai', {
			data: [
				'gpt-6-mini',
				'gpt-6-audio',
				'whisper-1',
				'gpt-6-pro',
				'gpt-5.5-pro-2026-04-23',
				'gpt-5-chat-latest'
			].map((id) => ({ id }))
		}).map((m) => m.id)
	).toEqual(['gpt-6-mini']);
	expect(
		parseModels('gemini', {
			data: [{ id: 'models/gemini-4-flash' }, { id: 'models/text-embedding-1' }]
		}).map((m) => m.id)
	).toEqual(['gemini-4-flash']);
	expect(
		parseModels('anthropic', {
			data: [
				{
					id: 'claude-x',
					capabilities: { thinking: { types: { disabled: { supported: false } } } }
				}
			]
		})[0]
	).toMatchObject({ thinks: true, canDisableThinking: false });
	expect(parseModels('openai', null)).toEqual([]);
});

test('a wrong Go key is caught by the allowance, not by the model list', async () => {
	const fetch = fakeFetch(({ url }) =>
		url.endsWith('/usage') ? new Response('{}', { status: 401 }) : Response.json(go)
	);
	await expect(
		checkAccount({ provider: 'opencode-go', secret: 'bad' }, { fetch })
	).rejects.toMatchObject({ code: 'account_key_invalid' });
	expect(fetch.seen[0]?.url).toBe('https://opencode.ai/inference/go/v1/usage');
});

test('reads the three allowance windows and refuses a format it does not know', async () => {
	const window = { status: 'ok', percent: 3, resetsAt: '2026-12-31T00:00:00.000Z' };
	const ok = fakeFetch(() =>
		Response.json({ usage: { rolling: window, weekly: window, monthly: window } })
	);
	expect(
		(await readAllowance({ provider: 'opencode-go', secret: 'x' }, { fetch: ok })).monthly.percent
	).toBe(3);
	await expect(
		readAllowance(
			{ provider: 'opencode-go', secret: 'x' },
			{ fetch: fakeFetch(() => Response.json({})) }
		)
	).rejects.toMatchObject({ code: 'provider_down' });
});
