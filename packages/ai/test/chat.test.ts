import { describe, expect, test } from 'vitest';
import {
	AiError,
	cacheWritten,
	REASONING_ROOM,
	streamChat,
	totalInput,
	type ChatEvent,
	type ChatRequest,
	type ProviderId
} from '../src/index.ts';
import { bodyOf, bytes, fakeFetch, sse, STREAMS, WIRE_OF } from './fake.ts';

const PROVIDERS = Object.keys(WIRE_OF) as ProviderId[];
const request: ChatRequest = {
	model: 'asked-model',
	maxTokens: 700,
	conversation: 'deal-1-seller',
	effort: 'none',
	messages: [
		{ role: 'system', content: 'RULES' },
		{ role: 'user', content: 'Turn 1' },
		{ role: 'assistant', content: 'A1' },
		{ role: 'user', content: 'Turn 2' }
	]
};
const account = (provider: ProviderId) => ({ provider, secret: 'test-secret-value' });

describe.each(PROVIDERS)('%s', (provider) => {
	const stream = STREAMS[WIRE_OF[provider]];

	test('streams text, then returns the same text, the real model and the tokens', async () => {
		const events: ChatEvent[] = [];
		const fetch = fakeFetch(() => new Response(stream));
		const result = await streamChat(account(provider), request, {
			fetch,
			onEvent: (e) => events.push(e)
		});
		expect(events[0]).toMatchObject({ kind: 'start', model: 'real-model' });
		expect(events.filter((e) => e.kind === 'start')).toHaveLength(1);
		expect(events.map((e) => (e.kind === 'text' ? e.delta : '')).join('')).toBe(result.text);
		expect(result).toMatchObject({
			text: 'Héllo 👋 40',
			model: 'real-model',
			finishReason: 'stop',
			usage: { input: 40, output: 9, cache_read: 60 }
		});
		expect(totalInput(result.usage)).toBe(100);
	});

	test('C6: the result is the same wherever the stream is cut', async () => {
		const all = bytes(stream);
		const whole = await streamChat(account(provider), request, {
			fetch: fakeFetch(() => new Response(stream))
		});
		for (let cut = 1; cut < all.length; cut++) {
			const fetch = fakeFetch(() => new Response(bodyOf(all, [cut])));
			expect(await streamChat(account(provider), request, { fetch })).toEqual(whole);
		}
	});

	test('CRLF line ends, one byte at a time', async () => {
		const all = bytes(stream.replaceAll('\n', '\r\n'));
		const cuts = Array.from({ length: all.length - 1 }, (_, i) => i + 1);
		const fetch = fakeFetch(() => new Response(bodyOf(all, cuts)));
		expect((await streamChat(account(provider), request, { fetch })).text).toBe('Héllo 👋 40');
	});

	test('a stream that just ends is an interrupted answer', async () => {
		const half = stream.slice(0, stream.indexOf('👋'));
		await expect(
			streamChat(account(provider), request, { fetch: fakeFetch(() => new Response(half)) })
		).rejects.toMatchObject({ status: 502, code: 'answer_interrupted' });
	});

	test('C2: stop on the first piece, in the middle and at the end', async () => {
		for (const at of [1, 2, 3]) {
			const control = new AbortController();
			let n = 0;
			const promise = streamChat(account(provider), request, {
				fetch: (_, init) =>
					Promise.resolve(
						new Response(
							new ReadableStream<Uint8Array>({
								async pull(c) {
									await new Promise((r) => setTimeout(r, 1));
									if (init.signal?.aborted) c.error(init.signal.reason);
									else if (++n === at) control.abort();
									else c.enqueue(bytes(stream.slice((n - 1) * 90, n * 90)));
								}
							})
						)
					),
				signal: control.signal
			});
			await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
		}
	});
});

test('C4: every provider error becomes one status and one code', async () => {
	const table: [number, number, string][] = [
		[401, 401, 'account_key_invalid'],
		[402, 402, 'account_no_credit'],
		[403, 403, 'provider_refused'],
		[404, 404, 'model_unavailable'],
		[413, 413, 'conversation_too_long'],
		[429, 429, 'account_limit'],
		[500, 502, 'provider_down'],
		[503, 502, 'provider_down'],
		[529, 502, 'provider_down'],
		[400, 400, 'provider_refused']
	];
	for (const [from, status, code] of table) {
		const fetch = fakeFetch(
			() => new Response('{"error":{"type":"X","message":"private words"}}', { status: from })
		);
		const error = await streamChat(account('opencode-go'), request, { fetch }).catch(
			(e: unknown) => e
		);
		expect(error).toBeInstanceOf(AiError);
		expect(error).toMatchObject({ status, code, reason: 'X' });
		expect(String(error)).not.toContain('private words');
	}
	const signedOut = fakeFetch(() => new Response('', { status: 401 }));
	await expect(streamChat(account('chatgpt'), request, { fetch: signedOut })).rejects.toMatchObject(
		{ code: 'account_signed_out' }
	);
	await expect(
		streamChat(account('openai'), request, {
			fetch: () => Promise.reject(new TypeError('fetch failed'))
		})
	).rejects.toMatchObject({ status: 502, code: 'provider_unreachable' });
});

test('an empty account is told apart from a limit that passes, whatever the status', async () => {
	for (const reason of ['insufficient_quota', 'credit_balance_exhausted']) {
		const body = JSON.stringify({ error: { code: reason } });
		const fetch = fakeFetch(() => new Response(body, { status: 429 }));
		await expect(streamChat(account('openai'), request, { fetch })).rejects.toMatchObject({
			status: 402,
			code: 'account_no_credit'
		});
	}
});

test('errors that arrive inside a stream are recognised too', async () => {
	const go = sse([
		{
			type: 'response.failed',
			response: { error: { code: 'subscription_sharing_usage_limit_exceeded' } }
		}
	]);
	await expect(
		streamChat(account('chatgpt'), request, { fetch: fakeFetch(() => new Response(go)) })
	).rejects.toMatchObject({ status: 429, code: 'account_limit' });
	const an = sse([{ type: 'error', error: { type: 'overloaded_error' } }]);
	await expect(
		streamChat(account('anthropic'), request, { fetch: fakeFetch(() => new Response(an)) })
	).rejects.toMatchObject({ code: 'provider_down' });
});

describe('what each provider is sent', () => {
	const send = async (provider: ProviderId, over: Partial<ChatRequest> = {}) => {
		const fetch = fakeFetch(() => new Response(STREAMS[WIRE_OF[provider]]));
		await streamChat(account(provider), { ...request, ...over }, { fetch });
		return fetch.seen[0] as NonNullable<(typeof fetch.seen)[0]>;
	};

	test('OpenCode Go gets a session id, our own name and an explicit effort', async () => {
		const { url, headers, body } = await send('opencode-go');
		expect(url).toBe('https://opencode.ai/inference/go/openai/v1/chat/completions');
		expect(headers).toMatchObject({
			'x-opencode-session': 'deal-1-seller',
			'user-agent': 'quiet-loss/0.1.0',
			authorization: 'Bearer test-secret-value'
		});
		expect(body).toMatchObject({
			reasoning_effort: 'none',
			max_tokens: 700,
			stream_options: { include_usage: true }
		});
		expect(body.response_format).toBeUndefined();
	});

	test('a model that must reason gets room for it', async () => {
		const { body } = await send('opencode-go', { effort: 'low', thinks: true });
		expect(body.max_tokens).toBe(700 + REASONING_ROOM);
	});

	test('ChatGPT gets no system message, no limit and no storage', async () => {
		const { body } = await send('chatgpt');
		expect(body.instructions).toBe('RULES');
		expect(JSON.stringify(body.input)).not.toContain('system');
		expect(body).toMatchObject({ store: false, stream: true });
		for (const banned of ['max_output_tokens', 'temperature', 'top_p'])
			expect(body[banned]).toBeUndefined();
		expect((await send('openai')).body.max_output_tokens).toBe(700);
	});

	test('Anthropic gets the native format with caching and thinking off', async () => {
		const { headers, body } = await send('anthropic');
		expect(headers['x-api-key']).toBe('test-secret-value');
		expect(headers.authorization).toBeUndefined();
		expect(body).toMatchObject({
			system: 'RULES',
			thinking: { type: 'disabled' },
			cache_control: { type: 'ephemeral' }
		});
		expect((await send('anthropic', { canDisableThinking: false })).body.thinking).toBeUndefined();
	});

	test('C10: messages keep their order and wording, so prefixes stay equal', async () => {
		const first = await send('opencode-go', { messages: request.messages.slice(0, 2) });
		const second = await send('opencode-go');
		const a = first.body.messages as unknown[];
		expect((second.body.messages as unknown[]).slice(0, a.length)).toEqual(a);
	});
});

describe('tools', () => {
	const tools = [
		{ name: 'list_findings', description: 'd', inputSchema: { type: 'object', properties: {} } }
	];
	const history: ChatRequest['messages'] = [
		{ role: 'user', content: 'q' },
		{
			role: 'assistant',
			content: '',
			toolCalls: [{ id: 'c1', name: 'list_findings', arguments: { a: 1 } }]
		},
		{ role: 'tool', toolCallId: 'c1', name: 'list_findings', content: '{"ok":true}' }
	];
	const streams: Partial<Record<ProviderId, string>> = {
		'opencode-go': sse([
			{
				choices: [
					{
						delta: {
							tool_calls: [
								{ index: 0, id: 'c9', function: { name: 'get_finding', arguments: '{"i' } }
							]
						}
					}
				]
			},
			{
				choices: [
					{
						delta: { tool_calls: [{ index: 0, function: { arguments: 'd":"e1"}' } }] },
						finish_reason: 'tool_calls'
					}
				]
			},
			'[DONE]'
		]),
		openai: sse([
			{
				type: 'response.output_item.done',
				item: {
					type: 'function_call',
					call_id: 'c9',
					name: 'get_finding',
					arguments: '{"id":"e1"}'
				}
			},
			{ type: 'response.completed', response: { usage: null } }
		]),
		anthropic: sse([
			{ type: 'message_start', message: { model: 'm' } },
			{
				type: 'content_block_start',
				index: 1,
				content_block: { type: 'tool_use', id: 'c9', name: 'get_finding' }
			},
			{
				type: 'content_block_delta',
				index: 1,
				delta: { type: 'input_json_delta', partial_json: '{"id":' }
			},
			{
				type: 'content_block_delta',
				index: 1,
				delta: { type: 'input_json_delta', partial_json: '"e1"}' }
			},
			{ type: 'message_delta', delta: { stop_reason: 'tool_use' } },
			{ type: 'message_stop' }
		])
	};
	test.each(Object.keys(streams) as ProviderId[])(
		'%s calls a tool and reads its result',
		async (provider) => {
			const fetch = fakeFetch(() => new Response(streams[provider]));
			const result = await streamChat(
				account(provider),
				{ ...request, messages: history, tools },
				{ fetch }
			);
			expect(result).toMatchObject({
				finishReason: 'toolCalls',
				toolCalls: [{ id: 'c9', name: 'get_finding', arguments: { id: 'e1' } }]
			});
			const sent = JSON.stringify(fetch.seen[0]?.body);
			expect(sent).toContain('c1');
			expect(sent).toContain('{\\"ok\\":true}');
		}
	);
});

test('a tool call that was cut off is never run with other arguments', async () => {
	const call = (args: string, finish: string) =>
		sse([
			{
				choices: [
					{
						delta: {
							tool_calls: [
								{ index: 0, id: 'c', function: { name: 'get_finding', arguments: args } }
							]
						},
						finish_reason: finish
					}
				]
			},
			'[DONE]'
		]);
	for (const [args, finish] of [
		['{"id":', 'length'],
		['{"id":', 'tool_calls'],
		['{"id":"e1"}', 'length']
	] as const) {
		const fetch = fakeFetch(() => new Response(call(args, finish)));
		await expect(streamChat(account('opencode-go'), request, { fetch })).rejects.toMatchObject({
			code: 'answer_interrupted'
		});
	}
	for (const [args, reason] of [
		['{"id":', 'refusal'],
		['{"id":', 'tool_use'],
		['', 'max_tokens']
	] as const) {
		const stream = sse([
			{ type: 'message_start', message: { model: 'm' } },
			{
				type: 'content_block_start',
				index: 0,
				content_block: { type: 'tool_use', id: 'c', name: 'get_finding' }
			},
			{
				type: 'content_block_delta',
				index: 0,
				delta: { type: 'input_json_delta', partial_json: args }
			},
			{ type: 'message_delta', delta: { stop_reason: reason } },
			{ type: 'message_stop' }
		]);
		const fetch = fakeFetch(() => new Response(stream));
		await expect(streamChat(account('anthropic'), request, { fetch })).rejects.toMatchObject({
			code: 'answer_interrupted'
		});
	}
});

test('Gemini gets the signature of its own tool call back', async () => {
	const signed = { google: { thought_signature: 'FIXTURE' } };
	const stream = sse([
		{
			choices: [
				{
					delta: {
						tool_calls: [
							{
								index: 0,
								id: 'c',
								function: { name: 'list_findings', arguments: '{}' },
								extra_content: signed
							}
						]
					},
					finish_reason: 'tool_calls'
				}
			]
		},
		'[DONE]'
	]);
	const fetch = fakeFetch(() => new Response(stream));
	const { toolCalls } = await streamChat(account('gemini'), request, { fetch });
	expect(toolCalls).toMatchObject([{ extraContent: signed }]);
	const bare = { id: 'd', name: 'list_findings', arguments: {} };
	const send = async (model: string, calls: typeof toolCalls) => {
		const messages = [
			...request.messages,
			{ role: 'assistant' as const, content: '', toolCalls: calls }
		];
		await streamChat(account('gemini'), { ...request, model, messages }, { fetch });
		const body = fetch.seen.at(-1)?.body as {
			messages: { tool_calls?: { extra_content?: unknown }[] }[];
		};
		return body.messages.at(-1)?.tool_calls?.map((c) => c.extra_content);
	};
	expect(await send('gemini-x', toolCalls)).toEqual([signed]);
	// A chat that began with another model has none. Only the first call of a message needs one.
	expect(await send('gemini-x', [bare, bare])).toEqual([
		{ google: { thought_signature: 'skip_thought_signature_validator' } },
		undefined
	]);
	expect(await send('hy4-flash', toolCalls)).toEqual([undefined]);
});

test('tokens nobody reported stay null, never 0', async () => {
	const bare = sse([{ choices: [{ delta: { content: 'x' }, finish_reason: 'stop' }] }, '[DONE]']);
	const { usage } = await streamChat(account('gemini'), request, {
		fetch: fakeFetch(() => new Response(bare))
	});
	expect(Object.values(usage).every((v) => v === null)).toBe(true);
	expect(cacheWritten(usage)).toBeNull();
	expect(totalInput(usage)).toBeNull();
});

test('an answer that never ends is cut, and the provider is told to stop', async () => {
	let cancelled = false;
	let pieces = 0;
	const endless = new ReadableStream<Uint8Array>({
		pull(controller) {
			pieces++;
			controller.enqueue(
				bytes(sse([{ type: 'response.output_text.delta', delta: 'x'.repeat(500) }]))
			);
		},
		cancel() {
			cancelled = true;
		}
	});
	const result = await streamChat(
		account('chatgpt'),
		{ ...request, maxTokens: 100 },
		{ fetch: fakeFetch(() => new Response(endless)) }
	);
	expect(result.finishReason).toBe('length');
	expect(result.text.length).toBeLessThan(1500);
	expect(pieces).toBeLessThan(10);
	expect(cancelled).toBe(true);
});
