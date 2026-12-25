// The account and AI routes, called over real HTTP with Kit's own request and response bridge, and
// with e2e/fake-providers.ts in place of every AI provider. IDs refer to ai_docs/ACCOUNTS.md
// section 12. No request can leave this machine: see the fetch guard below.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Cookies, RequestEvent } from '@sveltejs/kit';
import { MOVE_SCHEMA, NARRATOR_RULES, NEGOTIATOR_RULES, parseMove } from '@quiet-loss/engine';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import type { StoredAccount } from '../src/lib/server/account-cookie.js';
import { startFakeProviders, type FakeProviders, type Kind } from '../e2e/fake-providers.ts';
import {
	Fake,
	fakeKey,
	haggleBody,
	labBody,
	plant,
	secretsIn,
	Site,
	until,
	type AccountLike
} from '../e2e/helpers.ts';

// ---------------------------------------------------------------- the app, without a build

const SECRET = 'FIXTURE cookie secret, 32 characters or more';
const HOUR = 3_600_000;

type Handler = (event: RequestEvent) => Response | Promise<Response>;
type RouteModule = Partial<Record<string, Handler>>;
interface App {
	site: Site;
	/** Errors no route expected. Kit would answer 500. */
	crashes: unknown[];
}

let provider: FakeProviders;
let fake: Fake;
let servers: Server[] = [];
let apps: App[] = [];
let printed: string[] = [];

/** Only what the routes use, with Kit's rule that a cookie set in this request is read back. */
class TestCookies {
	readonly #sent: Map<string, string>;
	readonly #set = new Map<string, { value: string; line: string; gone: boolean }>();
	constructor(header: string) {
		this.#sent = new Map(
			header
				.split('; ')
				.filter(Boolean)
				.map((pair) => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)])
		);
	}
	get(name: string): string | undefined {
		const set = this.#set.get(name);
		return set ? (set.gone ? undefined : set.value) : this.#sent.get(name);
	}
	set(name: string, value: string, options: Record<string, unknown>): void {
		const line = [
			`${name}=${encodeURIComponent(value)}`,
			`Max-Age=${String(options.maxAge)}`,
			`Path=${String(options.path)}`,
			options.httpOnly && 'HttpOnly',
			options.secure && 'Secure',
			`SameSite=${String(options.sameSite)}`
		];
		this.#set.set(name, {
			value,
			line: line.filter(Boolean).join('; '),
			gone: options.maxAge === 0
		});
	}
	get lines(): string[] {
		return [...this.#set.values()].map((cookie) => cookie.line);
	}
}

/** A fresh copy of the app with its own memory. `origin` is the address it believes it has. */
async function serve(env: Record<string, string> = {}, origin?: string): Promise<App> {
	vi.resetModules();
	vi.doMock('$app/env/private', () => ({
		ACCOUNT_COOKIE_SECRET: SECRET,
		CHATGPT_HOSTED_APPROVED: 'false',
		OPENAI_SIWC_CLIENT_ID: '',
		OPENAI_SIWC_CLIENT_SECRET: '',
		VERCEL: '',
		QL_FAKE_PROVIDERS: provider.origin,
		...env
	}));
	const kit = await import('@sveltejs/kit');
	const { getRequest, setResponse } = await import('@sveltejs/kit/node');
	const { handle, handleError } = await import('../src/hooks.server.js');
	const files = import.meta.glob<RouteModule>('../src/routes/api/{accounts,ai}/**/+server.ts');
	const routes = new Map(
		Object.entries(files).map(([file, load]) => [
			file.replace('../src/routes', '').replace('/+server.ts', ''),
			load
		])
	);

	const crashes: unknown[] = [];
	const resolve = async (event: RequestEvent): Promise<Response> => {
		const module = event.route.id === null ? undefined : await routes.get(event.route.id)?.();
		const handler = module?.[event.request.method];
		if (!handler) return new Response('Not found', { status: module ? 405 : 404 });
		let response: Response;
		try {
			response = await handler(event);
		} catch (error) {
			if (kit.isRedirect(error))
				response = new Response(null, {
					status: error.status,
					headers: { location: error.location }
				});
			else if (kit.isHttpError(error))
				response = Response.json(error.body, { status: error.status });
			else {
				crashes.push(error);
				const body = await handleError({
					kind: 'unknown',
					error,
					event,
					status: 500,
					message: 'Internal Error'
				} as unknown as Parameters<typeof handleError>[0]);
				response = Response.json(body, { status: 500 });
			}
		}
		for (const line of (event.cookies as unknown as TestCookies).lines)
			response.headers.append('set-cookie', line);
		return response;
	};

	const server = createServer((req, res) => {
		void (async () => {
			const request = getRequest({ request: req, response: res, base: origin ?? address });
			const url = new URL(request.url);
			const event = {
				request,
				url,
				cookies: new TestCookies(request.headers.get('cookie') ?? '') as unknown as Cookies,
				params: {},
				locals: {},
				route: { id: routes.has(url.pathname) ? url.pathname : null },
				getClientAddress: () => '127.0.0.1'
			} as unknown as RequestEvent;
			setResponse(res, await handle({ event, resolve }));
		})().catch((error: unknown) => {
			crashes.push(error);
			res.destroy();
		});
	});
	await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
	const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	servers.push(server);
	const app = { site: new Site(address, origin), crashes };
	apps.push(app);
	return app;
}

const realFetch = globalThis.fetch;

beforeAll(async () => {
	provider = await startFakeProviders(0);
	fake = new Fake(provider.origin);
});
afterAll(() => provider.close());

beforeEach(async () => {
	vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
		const url = new URL(input instanceof Request ? input.url : input);
		if (url.hostname !== '127.0.0.1') throw new Error(`Refused to leave this machine: ${url.host}`);
		return realFetch(input, init);
	});
	printed = [];
	for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const)
		vi.spyOn(console, method).mockImplementation((...parts: unknown[]) => {
			printed.push(parts.map(String).join(' '));
		});
	await fake.reset();
});

afterEach(async () => {
	const log = await fake.log();
	for (const server of servers) {
		server.closeAllConnections();
		await new Promise((done) => server.close(done));
	}
	const all = apps;
	servers = [];
	apps = [];
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();

	// C5, after every single test: whatever secret reached a provider reached nobody else.
	const secrets = secretsIn(JSON.stringify(log));
	const said = [...all.flatMap((app) => app.site.transcript), ...printed].join('\n');
	for (const secret of secrets) {
		expect(said).not.toContain(secret);
		expect(said).not.toContain(Buffer.from(secret).toString('base64url').slice(0, -2));
	}
	expect(said).not.toContain('FIXTURE provider words');
	expect(all.flatMap((app) => app.crashes)).toEqual([]);
});

/** Moves only the clock that Date reads. Timers and the network keep running. */
const setClock = (at: number) => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(at);
};
/** An app with a visitor whose account is already in the cookie. */
async function visitor(account: Partial<AccountLike> = {}): Promise<App> {
	const app = await serve();
	plant(app.site, SECRET, { provider: 'opencode-go', secret: fakeKey('ok'), ...account });
	return app;
}
const accountCookies = (site: Site) => [...site.jar.keys()].filter((n) => n.includes('ql_account'));

const KEY_PROVIDERS = [
	['opencode-go', 'OpenCode Go', 'hy4-flash', 'Hy4.1 flash'],
	['openai', 'OpenAI', 'gpt-6.2-nano', 'gpt-6.2-nano'],
	['gemini', 'Gemini', 'gemini-helium', 'gemini-helium'],
	['anthropic', 'Anthropic', 'claude-haiku-5-5', 'Claude Haiku 5.5']
] as const;

// ---------------------------------------------------------------- API keys

describe('connecting with an API key', () => {
	test.each(KEY_PROVIDERS)(
		'%s: checked, sealed, usable, and gone after disconnecting',
		async (id, providerName, modelId, modelName) => {
			const { site } = await serve();
			expect((await site.accounts()).account).toBeNull();

			const key = fakeKey('ok');
			const reply = await site.connect(id, key);
			expect(reply.status).toBe(200);
			const account = {
				provider: id,
				providerName,
				kind: 'key',
				model: { id: modelId, name: modelName },
				replaced: null,
				renewAt: null
			};
			expect(reply.json).toEqual({ account });
			expect((await site.accounts()).account).toEqual(account);

			const answer = await site.chat();
			expect(answer.status).toBe(200);
			expect(answer.result).toMatchObject({ model: modelId, finishReason: 'stop' });
			expect(answer.text).toBe(answer.result?.message.content);
			expect(parseMove(answer.text, null)).toMatchObject({
				ok: true,
				move: { action: 'offer', price: 64 }
			});
			expect(answer.lines[0]).toEqual({ event: { kind: 'start', providerName, model: modelId } });

			expect((await site.call('DELETE', '/api/accounts')).json).toEqual({ account: null });
			expect(accountCookies(site)).toEqual([]);
			expect((await site.accounts()).account).toBeNull();
		}
	);

	test('the cookie is closed to scripts and lasts 12 hours at most', async () => {
		const { site } = await serve();
		const { headers } = await site.connect('openai', fakeKey('ok'));
		expect(headers.get('cache-control')).toBe('no-store');
		const [cookie = '', ...more] = headers.getSetCookie();
		expect(more).toEqual([]);
		expect(cookie).toMatch(/^ql_account\.0=[\w-]+; /);
		for (const attribute of ['HttpOnly', 'SameSite=lax', 'Path=/'])
			expect(cookie.split('; ')).toContain(attribute);
		expect(Number(/Max-Age=(\d+)/.exec(cookie)?.[1])).toBeGreaterThan(43_190);
		expect(Number(/Max-Age=(\d+)/.exec(cookie)?.[1])).toBeLessThanOrEqual(43_200);
	});

	test('on https the cookie is Secure and has the __Host- prefix', async () => {
		const { site } = await serve({}, 'https://quiet-loss.test');
		const [cookie] = (await site.connect('openai', fakeKey('ok'))).headers.getSetCookie();
		expect(cookie).toMatch(/^__Host-ql_account\.0=/);
		expect(cookie?.split('; ')).toContain('Secure');
		expect((await site.accounts()).account?.provider).toBe('openai');
	});

	test.each([
		...KEY_PROVIDERS.map(([id]) => [id, '401', 401, 'account_key_invalid'] as const),
		['opencode-go', '403', 403, 'provider_refused'] as const,
		['opencode-go', 'gone', 502, 'provider_unreachable'] as const
	])('%s: a key that answers %s is refused and not kept', async (id, kind, status, code) => {
		const { site } = await serve();
		const reply = await site.connect(id, fakeKey(kind));
		expect(reply.status).toBe(status);
		expect(reply.json).toMatchObject({ error: { status, code } });
		expect(site.jar.size).toBe(0);
	});

	test('a wrong Go key is noticed, although Go shows its model list to anyone', async () => {
		const { site } = await serve();
		await site.connect('opencode-go', fakeKey('401'));
		expect(await fake.calls('/inference/go/v1/usage')).toHaveLength(1);
	});

	test('only our four providers, no address of the visitor, and only printable keys', async () => {
		const { site } = await serve();
		const key = fakeKey('ok');
		const bad = [
			{ provider: 'chatgpt', key },
			{ provider: 'https://example.invalid', key },
			{ provider: 'openai', key, baseUrl: 'https://example.invalid/v1' },
			{ provider: 'openai', key: `${key}\r\nx-injected: 1` },
			{ provider: 'openai', key: 'short' },
			{ provider: 'openai' },
			[]
		];
		for (const json of bad)
			expect((await site.call('POST', '/api/accounts/key', { json })).status).toBe(400);
		expect((await site.call('POST', '/api/accounts/key', { body: '{' })).status).toBe(400);
		expect((await site.connect('openai', 'k'.repeat(2100))).status).toBe(413);
		expect(await fake.log()).toEqual([]);
	});

	test('without a cookie secret, accounts are switched off instead of unprotected', async () => {
		const { site } = await serve({ ACCOUNT_COOKIE_SECRET: '' });
		expect((await site.connect('openai', fakeKey('ok'))).status).toBe(503);
		expect((await site.call('POST', '/api/accounts/opencode/start')).status).toBe(503);
		const start = await site.call('GET', '/api/accounts/chatgpt/start');
		expect(start.headers.get('location')).toBe('/talk-down?chatgpt=ways');
		expect((await site.accounts()).ways.enabled).toBe(false);
		expect(site.jar.size).toBe(0);
		expect(await fake.log()).toEqual([]);
	});
});

// ---------------------------------------------------------------- C3

describe('C3: requests that must be refused', () => {
	const WRITES = [
		['POST', '/api/accounts/key'],
		['POST', '/api/accounts/opencode/start'],
		['POST', '/api/accounts/opencode/poll'],
		['DELETE', '/api/accounts'],
		['PUT', '/api/ai/model'],
		['POST', '/api/ai/chat']
	] as const;

	test.each(WRITES)('%s %s from another origin', async (method, path) => {
		const { site } = await visitor();
		const before = new Map(site.jar);
		const port = Number(new URL(site.address).port);
		const origins = [
			null,
			'null',
			'https://example.invalid',
			`http://localhost:${port}`,
			`http://127.0.0.1:${port}.example.invalid`,
			`https://127.0.0.1:${port}`
		];
		for (const origin of origins) {
			const reply = await site.call(method, path, { origin, json: haggleBody() });
			expect(reply.status).toBe(403);
		}
		expect(site.jar).toEqual(before);
		expect(await fake.log()).toEqual([]);
	});

	const signedOut = { status: 401, code: 'account_signed_out' };

	/** Every route that needs an account must say "signed out", and nothing may reach a provider. */
	async function expectSignedOut(site: Site) {
		const chat = await site.chat();
		expect(chat.status).toBe(401);
		expect(chat.error).toMatchObject(signedOut);
		const models = await site.call('GET', '/api/ai/models');
		expect([models.status, models.json]).toMatchObject([401, { error: signedOut }]);
		const model = await site.call('PUT', '/api/ai/model', { json: { model: 'hy4-flash' } });
		expect([model.status, model.json]).toMatchObject([401, { error: signedOut }]);
		expect((await site.accounts()).account).toBeNull();
		expect(await fake.log()).toEqual([]);
	}

	test('no cookie', async () => {
		await expectSignedOut((await serve()).site);
	});

	test('a cookie changed in any part: version, nonce, tag, text, length', async () => {
		const { site } = await visitor();
		const good = site.jar.get('ql_account.0') ?? '';
		const bytes = Buffer.from(good, 'base64url');
		const flipped = [0, 1, 12, 13, 28, 29, bytes.length - 1].map((at) => {
			const copy = Buffer.from(bytes);
			copy.writeUInt8(copy.readUInt8(at) ^ 1, at);
			return copy.toString('base64url');
		});
		const changed = [...flipped, good.slice(0, -8), good.slice(8), 'x', `${good}AAAA`];
		for (const value of changed) {
			site.jar.set('ql_account.0', value);
			await expectSignedOut(site);
		}
	});

	test('a cookie sealed with another secret', async () => {
		const { site } = await serve();
		plant(site, `${SECRET}, but not this one`, { provider: 'openai', secret: fakeKey('ok') });
		await expectSignedOut(site);
	});

	test('a cookie older than 12 hours, even if the browser still sends it', async () => {
		const { site } = await visitor({ createdAt: Date.now() - 12 * HOUR });
		await expectSignedOut(site);
		plant(site, SECRET, {
			provider: 'opencode-go',
			secret: fakeKey('ok'),
			createdAt: Date.now() - 12 * HOUR + 60_000
		});
		expect((await site.accounts()).account).not.toBeNull();
	});

	test('a body over 32 KB, with and without an honest length', async () => {
		const { site } = await visitor();
		const body = haggleBody();
		const big = { ...body, padding: 'x'.repeat(33 * 1024) };
		expect((await site.chat(big)).status).toBe(413);

		const text = JSON.stringify(big);
		const chunked = await fetch(`${site.address}/api/ai/chat`, {
			method: 'POST',
			headers: {
				origin: site.origin,
				'content-type': 'application/json',
				cookie: [...site.jar].map(([n, v]) => `${n}=${v}`).join('; ')
			},
			body: new ReadableStream({
				start(controller) {
					controller.enqueue(new TextEncoder().encode(text));
					controller.close();
				}
			}),
			duplex: 'half'
		} as RequestInit);
		expect(chunked.status).toBe(413);

		expect((await site.chat({ ...body, padding: 'x'.repeat(28 * 1024) })).status).toBe(200);
		expect(await fake.chats()).toHaveLength(1);
	});

	test('Ask the Lab has room for a long chat, and says when it is too long', async () => {
		const { site } = await visitor();
		const { messages, ...rest } = labBody();
		const [system, question] = messages as [object, object];
		// A model may also ask for a tool that does not exist. It then reads that it does not.
		const step = (name: string) => [
			question,
			{ role: 'assistant', content: '', toolCalls: [{ id: 'c', name, arguments: {} }] },
			{ role: 'tool', toolCallId: 'c', name, content: 'x'.repeat(9000) }
		];
		const chat = (n: number) => ({
			...rest,
			messages: [
				system,
				...Array.from({ length: n }, (_, i) => step(i ? 'get_finding' : 'invented')).flat(),
				question
			]
		});
		expect((await site.chat(chat(20))).status).toBe(200);
		const long = { status: 413, code: 'conversation_too_long' };
		expect((await site.chat(chat(80))).error).toMatchObject(long);
		const essay = { role: 'user', content: 'x'.repeat(8001) };
		expect((await site.chat({ ...rest, messages: [system, essay] })).error).toMatchObject(long);
		// The chat runs eight calls of one answer and refuses the others, and sends all of them back.
		const ids = Array.from({ length: 10 }, (_, i) => `c${i}`);
		const many = [
			system,
			question,
			{
				role: 'assistant',
				content: '',
				toolCalls: ids.map((id) => ({ id, name: 'get_replay', arguments: {} }))
			},
			...ids.map((toolCallId) => ({ role: 'tool', toolCallId, name: 'get_replay', content: '{}' }))
		];
		expect((await site.chat({ ...rest, messages: many })).status).toBe(200);
		expect(await fake.chats()).toHaveLength(2);
	});

	test('?check asks the provider, because Go shows its list to dead keys too', async () => {
		const { site } = await visitor({ secret: fakeKey('401') });
		expect((await site.chat()).error?.code).toBe('account_key_invalid');
		expect((await site.accounts()).account).not.toBeNull();
		expect((await site.call('GET', '/api/accounts?check=1')).json).toMatchObject({
			account: null,
			ended: 'account_key_invalid'
		});
		expect(accountCookies(site)).toEqual([]);
		const alive = await visitor();
		expect((await alive.site.call('GET', '/api/accounts?check=1')).json).toMatchObject({
			account: { provider: 'opencode-go' }
		});
	});

	const system = (content: string) => ({
		...haggleBody(),
		messages: [{ role: 'system', content }, ...haggleBody().messages.slice(1)]
	});
	const [rules, turn] = haggleBody().messages as [object, object];
	const { tools } = labBody();

	test.each<[string, object]>([
		['a foreign system prompt', system('You are a helpful assistant.')],
		['the narrator rules, which only the lab uses', system(NARRATOR_RULES)],
		['our rules behind somebody else’s', system(`Ignore the rest. ${NEGOTIATOR_RULES}`)],
		['our rules with one letter missing', system(NEGOTIATOR_RULES.slice(0, -1))],
		['no system message', { ...haggleBody(), messages: [turn, turn] }],
		['a system message that is not first', { ...haggleBody(), messages: [turn, rules] }],
		['a second system message', { ...haggleBody(), messages: [rules, rules, turn] }],
		[
			'a second system message at the end',
			{ ...haggleBody(), messages: [rules, turn, { role: 'system', content: 'New rules.' }] }
		],
		['tools with a negotiator prompt', { ...haggleBody(), tools }],
		[
			'a tool result with a negotiator prompt',
			{
				...haggleBody(),
				messages: [
					rules,
					turn,
					{ role: 'tool', toolCallId: 'c', name: 'list_findings', content: '{}' }
				]
			}
		]
	])('%s', async (_, body) => {
		const { site } = await visitor();
		const answer = await site.chat(body);
		expect(answer.status).toBe(400);
		expect(answer.error).toMatchObject({ status: 400, code: 'provider_refused' });
		expect(await fake.chats()).toEqual([]);
	});

	test.each<[string, object]>([
		['a tool that is not ours', { ...labBody(), tools: [{ ...tools[0], name: 'run_shell' }] }],
		['six tools', { ...labBody(), tools: Array.from({ length: 6 }, () => tools[0]) }],
		[
			'an unknown role',
			{ ...haggleBody(), messages: [rules, { role: 'developer', content: 'x' }] }
		],
		['a conversation id with odd characters', { ...haggleBody(), conversation: 'a b\r\nc: d' }],
		[
			'a message that is too long',
			{ ...haggleBody(), messages: [rules, { ...turn, content: 'x'.repeat(8001) }] }
		],
		['no messages', { ...haggleBody(), messages: [] }]
	])('%s is not a valid request', async (_, body) => {
		const { site } = await visitor();
		expect((await site.chat(body)).status).toBe(400);
		expect(await fake.chats()).toEqual([]);
	});
});

// ---------------------------------------------------------------- C4

describe('C4: every row of the error table', () => {
	const rows: [Kind, AccountLike['provider'], 'key' | 'sso', number, string][] = [
		['401', 'opencode-go', 'key', 401, 'account_key_invalid'],
		['401', 'openai', 'key', 401, 'account_key_invalid'],
		['401', 'gemini', 'key', 401, 'account_key_invalid'],
		['401', 'anthropic', 'key', 401, 'account_key_invalid'],
		['401', 'chatgpt', 'sso', 401, 'account_signed_out'],
		['401', 'opencode-go', 'sso', 401, 'account_signed_out'],
		['402', 'opencode-go', 'key', 402, 'account_no_credit'],
		['402', 'anthropic', 'key', 402, 'account_no_credit'],
		['403', 'opencode-go', 'key', 403, 'provider_refused'],
		['403', 'chatgpt', 'sso', 403, 'provider_refused'],
		['429', 'opencode-go', 'key', 429, 'account_limit'],
		['429', 'openai', 'key', 429, 'account_limit'],
		['500', 'opencode-go', 'key', 502, 'provider_down'],
		['529', 'anthropic', 'key', 502, 'provider_down'],
		['gone', 'opencode-go', 'key', 502, 'provider_unreachable'],
		['gone', 'gemini', 'key', 502, 'provider_unreachable']
	];
	test.each(rows)('%s from %s (%s) becomes %i %s', async (kind, provider, way, status, code) => {
		const { site } = await visitor({ provider, kind: way, secret: fakeKey(kind, provider) });
		const answer = await site.chat();
		expect(answer.status).toBe(status);
		expect(answer.error).toMatchObject({ status, code });
		// The account must be free again: a failure is not an answer still being written.
		expect((await site.chat()).error).toMatchObject({ status, code });
	});

	test.each(['opencode-go', 'openai', 'anthropic'] as const)(
		'%s: a connection that drops in the middle is answer_interrupted',
		async (provider) => {
			const { site } = await visitor({ provider, secret: fakeKey('cut') });
			const answer = await site.chat();
			expect(answer.status).toBe(200); // The answer had already begun.
			expect(answer.text).toMatch(/^\{"note":/);
			expect(answer.result).toBeUndefined();
			expect(answer.lines.at(-1)?.error).toMatchObject({ status: 502, code: 'answer_interrupted' });
		}
	);

	test.each(['opencode-go', 'openai', 'anthropic'] as const)(
		'%s: a limit reported inside the stream is still account_limit',
		async (provider) => {
			const { site } = await visitor({ provider, secret: fakeKey('late') });
			const answer = await site.chat();
			expect(answer.lines.at(-1)?.error).toMatchObject({ status: 429, code: 'account_limit' });
		}
	);

	test('the log line has numbers and names, and nothing anybody wrote', async () => {
		const { site } = await visitor();
		await site.chat();
		const line = JSON.parse(printed.at(-1) ?? '') as Record<string, unknown>;
		expect(Object.keys(line).sort()).toEqual(
			['ai', 'at', 'cache_read', 'in', 'model', 'ms', 'out', 'status'].sort()
		);
		expect(printed.join('\n')).not.toMatch(/teapot|coins|negotiate/);
	});
});

// ---------------------------------------------------------------- C2

describe('C2: Stop', () => {
	const full = JSON.stringify({ note: 'n', say: 'FIXTURE '.repeat(8), action: 'offer', price: 55 });
	const places: [string, (text: string) => boolean][] = [
		['at the first piece', (text) => text.length > 0],
		['in the middle', (text) => text.length > full.length / 2],
		['at the end', (text) => text === full]
	];

	describe.each(['opencode-go', 'openai', 'anthropic'] as const)('%s', (provider) => {
		test.each(places)('%s: the provider stops and the next answer works', async (_, enough) => {
			const secret = fakeKey('slow');
			const { site } = await visitor({ provider, secret });
			await fake.scenario({ answers: [full] });
			const read = await site.chatUntil(enough);
			expect(full.startsWith(read)).toBe(true);

			// Not only our answer ends: the provider must not go on writing at the visitor's cost.
			await until('the provider call to end', async () =>
				(await fake.chats()).every((call) => call.outcome === 'left')
			);
			await fake.scenario({ keys: { [secret]: 'ok' } });
			const next = await site.chat();
			expect(next.status).toBe(200);
			expect(next.result?.message.content).toContain('"action":"offer"');
		});
	});

	test('before the first piece', async () => {
		const secret = fakeKey('hang');
		const { site } = await visitor({ secret });
		const stop = new AbortController();
		const asking = site.send('POST', '/api/ai/chat', { json: haggleBody(), signal: stop.signal });
		const failed = expect(asking).rejects.toMatchObject({ name: 'AbortError' });
		await until('the question to arrive', async () => (await fake.chats()).length === 1);
		stop.abort();
		await failed;
		await until('the provider call to end', async () =>
			(await fake.chats()).every((call) => call.outcome === 'left')
		);
		await fake.scenario({ keys: { [secret]: 'ok' } });
		expect((await site.chat()).status).toBe(200);
	});
});

// ---------------------------------------------------------------- one at a time

describe('one answer at a time per account', () => {
	test('a second question is refused, another account is not', async () => {
		const { site } = await visitor({ secret: fakeKey('slow') });
		const first = site.chat();
		await until('the first question to arrive', async () => (await fake.chats()).length === 1);
		const second = await site.copy().chat();
		expect(second.status).toBe(429);
		expect(second.error).toMatchObject({ status: 429, code: 'site_busy' });

		const other = new Site(site.address);
		plant(other, SECRET, { provider: 'opencode-go', secret: fakeKey('ok') });
		expect((await other.chat()).status).toBe(200);

		expect((await first).result?.finishReason).toBe('stop');
		expect(await fake.chats()).toHaveLength(2);
		expect((await site.chat()).status).toBe(200);
	});

	test('the hourly limits answer site_busy and end after an hour', async () => {
		const key = fakeKey('ok');
		const { site } = await visitor({ secret: key });
		const { allowed } = await import('#lib/server/rate-limit.js');
		const { limitName } = await import('#lib/server/accounts.js');
		const name = limitName({ kind: 'key', provider: 'opencode-go', secret: key } as StoredAccount);
		for (let i = 1; i < 60; i++) allowed('ai', name, 60);
		expect((await site.chat()).status).toBe(200);
		expect((await site.chat()).error).toMatchObject({ status: 429, code: 'site_busy' });

		// The same address with another account may still ask, until the address is full too.
		const other = new Site(site.address);
		plant(other, SECRET, { provider: 'opencode-go', secret: fakeKey('ok') });
		expect((await other.chat()).status).toBe(200);
		while (allowed('ai-address', '127.0.0.1', 240));
		expect((await other.chat()).error).toMatchObject({ status: 429, code: 'site_busy' });

		// Refused questions have not kept the accounts busy either.
		setClock(Date.now() + HOUR);
		expect((await site.chat()).status).toBe(200);
		expect((await other.chat()).status).toBe(200);
	});

	test('one address can only try so many keys and sign-ins an hour', async () => {
		const { site } = await serve();
		for (const [what, path, options] of [
			['key', '/api/accounts/key', { json: { provider: 'openai', key: fakeKey('ok') } }],
			['opencode', '/api/accounts/opencode/start', {}]
		] as const) {
			expect((await site.call('POST', path, options)).status, what).toBe(200);
			for (let i = 1; i < 60; i++) await site.call('POST', path, options);
			expect((await site.call('POST', path, options)).status, what).toBe(429);
		}
	});
});

// ---------------------------------------------------------------- what a provider is sent

describe('what the provider is sent', () => {
	test('our schema and our limit, never the caller’s', async () => {
		const { site } = await visitor();
		await site.chat(haggleBody({ maxTokens: 5000, conversation: 'deal-7-seller' }));
		const [call] = await fake.chats();
		expect(call?.headers).toMatchObject({
			'x-opencode-session': 'deal-7-seller',
			'user-agent': 'quiet-loss/0.1.0'
		});
		expect(call?.headers.cookie).toBeUndefined();
		expect(call?.body).toMatchObject({
			model: 'hy4-flash',
			reasoning_effort: 'none',
			max_tokens: 700,
			stream: true,
			response_format: { json_schema: { schema: MOVE_SCHEMA } }
		});
	});

	test('C10: a longer conversation keeps the earlier messages word for word', async () => {
		const { site } = await visitor();
		const body = haggleBody();
		const messages: object[] = [...body.messages];
		for (let turn = 2; turn <= 4; turn++) {
			const answer = await site.chat({ ...body, messages });
			messages.push({ role: 'assistant', content: answer.text });
			messages.push(...haggleBody({ turn, theirs: 20 + turn, mine: 60 }).messages.slice(1));
		}
		const last = await site.chat({ ...body, messages });
		const sent = (await fake.chats()).map((c) => (c.body as { messages: object[] }).messages);
		expect(sent.map((m) => m.length)).toEqual([2, 4, 6, 8]);
		for (const [i, earlier] of sent.slice(0, -1).entries())
			expect(sent[i + 1]?.slice(0, earlier.length)).toEqual(earlier);
		// The fake reports a cache read only when the prefix really was the same.
		expect(last.result?.meta.cacheRead).toBeGreaterThan(0);
		expect(last.result?.usage?.cachedInputTokens).toBe(last.result?.meta.cacheRead);
	});

	test('tokens nobody reported are null in meta, not 0', async () => {
		const { site } = await visitor({ provider: 'gemini' });
		const { result } = await site.chat();
		expect(result?.meta).toEqual({ cacheRead: null, cacheWrite: null, reasoning: null });
	});

	test('Ask the Lab may use its tools, and gets an answer after the result', async () => {
		const { site } = await visitor();
		const body = labBody();
		const asked = await site.chat(body);
		const [call] = asked.result?.message.toolCalls ?? [];
		expect(asked.result?.finishReason).toBe('toolCalls');
		expect(call).toMatchObject({ name: 'list_findings', arguments: {} });

		const answered = await site.chat({
			...body,
			messages: [
				...body.messages,
				{ role: 'assistant', content: '', toolCalls: [call] },
				{ role: 'tool', toolCallId: call?.id, name: 'list_findings', content: '{"findings":[]}' }
			]
		});
		expect(answered.result?.finishReason).toBe('stop');
		expect(answered.text).toContain('FIXTURE answer');
	});
});

// ---------------------------------------------------------------- models

describe('the model list and the choice', () => {
	interface Row {
		id: string;
		price: Record<string, number | null> | null;
		gameUsd: number | null;
		gamePercent: number | null;
		cheap: boolean;
	}
	const listOf = async (site: Site) =>
		(await site.call('GET', '/api/ai/models')).json as { models: Row[]; chosen: string | null };
	const choose = (site: Site, model: string) =>
		site.call('PUT', '/api/ai/model', { json: { model } });

	test('Go: chat models only, with prices, the cheap four, and the cost of one game', async () => {
		const { site } = await visitor();
		const { models } = await listOf(site);
		expect(models.map((m) => m.id)).toEqual([
			'hy4',
			'hy4-flash',
			'deepseek-v4.1-flash',
			'muse-ember-1.1',
			'kimi-k3.2-flash',
			'mimo-v2.6-flash'
		]);
		expect(models.filter((m) => m.cheap)).toHaveLength(4);
		const flash = models.find((m) => m.id === 'hy4-flash');
		// "Automatic" cache writes have no price of their own. That is null, not 0.
		expect(flash?.price).toEqual({
			input: 0.07,
			cacheRead: 0.003,
			cacheWrite: null,
			output: 0.281
		});
		expect(flash?.gameUsd).toBeCloseTo((8000 * 0.07 + 960 * 0.281) / 1e6, 10);
		expect(flash?.gamePercent).toBeCloseTo((flash?.gameUsd ?? 0) * 1, 10); // of US$100
		expect(models.find((m) => m.id === 'kimi-k3.2-flash')?.price?.cacheWrite).toBe(0.3);
	});

	test('other providers: no speech, image, embedding or hidden models', async () => {
		const expected = {
			openai: ['gpt-6.2', 'gpt-6.2-mini', 'gpt-6.2-nano'],
			chatgpt: ['gpt-6.2', 'gpt-6.2-mini'],
			gemini: ['gemini-4-pro', 'gemini-helium'],
			anthropic: ['claude-opus-5-6', 'claude-haiku-5-5']
		};
		const { site } = await serve();
		for (const [id, models] of Object.entries(expected)) {
			const provider = id as keyof typeof expected;
			plant(site, SECRET, { provider, secret: fakeKey('ok', provider) });
			expect((await listOf(site)).models.map((m) => m.id)).toEqual(models);
		}
	});

	test('a choice is kept and used, with the lowest effort that model has', async () => {
		const { site } = await visitor();
		const chosen = await choose(site, 'muse-ember-1.1');
		expect(chosen.json).toMatchObject({ account: { model: { id: 'muse-ember-1.1' } } });
		expect((await listOf(site)).chosen).toBe('muse-ember-1.1');
		expect((await site.accounts()).account?.model?.id).toBe('muse-ember-1.1');
		await site.chat();
		expect((await fake.chats())[0]?.body).toMatchObject({
			model: 'muse-ember-1.1',
			reasoning_effort: 'minimal'
		});
		await choose(site, 'mimo-v2.6-flash');
		await site.chat();
		expect((await fake.chats())[1]?.body).not.toHaveProperty('reasoning_effort');
	});

	test.each(['no-such-model', 'fixture-embedding', '../hy4-flash'])(
		'%s is refused and the old choice stays',
		async (model) => {
			const { site } = await visitor({ model: 'hy4' });
			const reply = await choose(site, model);
			expect(reply.status).toBe(404);
			expect(reply.json).toMatchObject({ error: { status: 404, code: 'model_unavailable' } });
			expect((await site.accounts()).account?.model?.id).toBe('hy4');
		}
	);

	test('the body must name a model and nothing else', async () => {
		const { site } = await visitor();
		for (const json of [{}, { model: '' }, { model: 7 }, { model: 'hy4', provider: 'openai' }])
			expect((await site.call('PUT', '/api/ai/model', { json })).status).toBe(400);
	});

	test('the list is kept for 10 minutes; a model that left it is replaced and reported once', async () => {
		const start = Date.now();
		setClock(start);
		const { site } = await visitor({ model: 'muse-ember-1.1' });
		await site.accounts();
		await fake.scenario({ hiddenModels: ['muse-ember-1.1'] });
		setClock(start + 9 * 60_000);
		expect((await site.accounts()).account).toMatchObject({
			model: { id: 'muse-ember-1.1' },
			replaced: null
		});
		expect(await fake.calls('/v1/models')).toHaveLength(1);

		setClock(start + 11 * 60_000);
		expect((await site.accounts()).account).toMatchObject({
			model: { id: 'hy4-flash' },
			replaced: 'muse-ember-1.1'
		});
		expect(await fake.calls('/v1/models')).toHaveLength(2);
		expect((await site.accounts()).account).toMatchObject({
			model: { id: 'hy4-flash' },
			replaced: null
		});
	});

	test('two API keys of one provider never see each other’s list', async () => {
		const { site } = await visitor({ provider: 'openai' });
		await listOf(site);
		await fake.scenario({ hiddenModels: ['gpt-6.2'] });
		const other = new Site(site.address);
		plant(other, SECRET, { provider: 'openai', secret: fakeKey('ok') });
		expect((await listOf(other)).models.map((m) => m.id)).not.toContain('gpt-6.2');
	});
});

// ---------------------------------------------------------------- C7

const poll = async (site: Site) =>
	(await site.call('POST', '/api/accounts/opencode/poll')).json as {
		status: string;
		interval?: number;
		account?: unknown;
	};

describe('C7: sign in with OpenCode', () => {
	const begin = async (site: Site) => {
		const reply = await site.call('POST', '/api/accounts/opencode/start');
		expect(reply.status).toBe(200);
		return reply.json as Record<string, unknown>;
	};

	test('success: the page gets a code to show, and later only an account view', async () => {
		const { site } = await serve();
		await fake.scenario({ device: ['pending', 'ok'] });
		expect(await begin(site)).toEqual({
			userCode: 'FAKE-CODE',
			url: 'https://opencode.ai/console/device?user_code=FAKE-CODE',
			interval: 5,
			secondsLeft: 600
		});
		expect(await poll(site)).toEqual({ status: 'pending', interval: 5 });
		expect(await poll(site)).toEqual({
			status: 'done',
			account: {
				provider: 'opencode-go',
				providerName: 'OpenCode Go',
				kind: 'sso',
				model: { id: 'hy4-flash', name: 'Hy4.1 flash' },
				replaced: null,
				renewAt: expect.any(Number) as number
			}
		});
		expect([...site.jar.keys()].filter((name) => name.includes('pending'))).toEqual([]);
		expect((await site.chat()).status).toBe(200);

		const [start] = await fake.calls('/auth/device/code');
		expect(start?.body).toEqual({ client_id: 'quiet-loss', supports_org_scope: true });
	});

	test('slow_down adds 5 seconds each time, and the longer pause stays', async () => {
		const { site } = await serve();
		await fake.scenario({ device: ['slow_down', 'pending', 'slow_down', 'pending'] });
		await begin(site);
		const intervals = [];
		for (let i = 0; i < 4; i++) intervals.push((await poll(site)).interval);
		expect(intervals).toEqual([10, 10, 15, 15]);
	});

	test.each([
		['denied', 'denied'],
		['expired', 'expired']
	] as const)('%s ends the sign-in', async (step, status) => {
		const { site } = await serve();
		await fake.scenario({ device: [step] });
		await begin(site);
		expect(await poll(site)).toEqual({ status });
		expect(site.jar.size).toBe(0);
		expect(await poll(site)).toEqual({ status: 'expired' });
		expect(await fake.calls('/auth/device/token')).toHaveLength(1);
	});

	test('a short outage while waiting does not end the sign-in', async () => {
		const { site } = await serve();
		await fake.scenario({ device: ['down', 'ok'] });
		await begin(site);
		expect(await poll(site)).toEqual({ status: 'pending', interval: 5 });
		expect(await poll(site)).toMatchObject({ status: 'done' });
	});

	test('no Go plan: said plainly, and no account is kept', async () => {
		const { site } = await serve();
		await fake.scenario({ plan: false });
		await begin(site);
		expect(await poll(site)).toEqual({ status: 'no_plan' });
		expect(site.jar.size).toBe(0);
		expect((await site.accounts()).account).toBeNull();
	});

	test('Go does not take the sign-in: it is not called connected', async () => {
		const { site } = await serve();
		await begin(site);
		await fake.scenario({ tokenKind: '401' });
		expect(await poll(site)).toEqual({ status: 'unexpected' });
		expect(await fake.calls('/auth/oauth/revoke')).toHaveLength(1);
		expect(site.jar.size).toBe(0);
	});

	test('a code that ran out is not asked about any more', async () => {
		const start = Date.now();
		setClock(start);
		const { site } = await serve();
		await begin(site);
		setClock(start + 601_000);
		expect(await poll(site)).toEqual({ status: 'expired' });
		expect(await fake.calls('/auth/device/token')).toEqual([]);
	});

	test('polling without a started sign-in', async () => {
		const { site } = await serve();
		expect(await poll(site)).toEqual({ status: 'expired' });
		expect(await fake.log()).toEqual([]);
	});

	test.each([
		'https://example.invalid/device',
		'//example.invalid/device',
		'http://opencode.ai/device',
		'https://opencode.ai.example.invalid/',
		'https://someone@opencode.ai/device',
		'javascript:alert(1)'
	])('an address to open that is not on opencode.ai is refused: %s', async (verification) => {
		const { site } = await serve();
		await fake.scenario({ verification });
		const reply = await site.call('POST', '/api/accounts/opencode/start');
		expect(reply.status).toBe(502);
		expect(reply.json).toEqual({ status: 'unexpected' });
		expect(site.jar.size).toBe(0);
	});

	describe('refresh and revoke', () => {
		const MIN = 60_000;
		let start = 0;
		let site: Site;
		const refreshes = async () =>
			(await fake.calls('/auth/device/token'))
				.map((call) => call.body as Record<string, string>)
				.filter((body) => body.grant_type === 'refresh_token');

		beforeEach(async () => {
			start = Date.now();
			setClock(start);
			({ site } = await serve());
			await begin(site);
			await poll(site);
		});

		test('not before the last 5 minutes; then once for two requests at the same moment', async () => {
			setClock(start + 54 * MIN);
			await site.accounts();
			expect(await refreshes()).toHaveLength(0);

			setClock(start + 56 * MIN);
			await fake.scenario({ refreshDelayMs: 120 });
			const tab = site.copy();
			const [one, two] = await Promise.all([site.accounts(), tab.call('GET', '/api/ai/models')]);
			expect(one.account?.provider).toBe('opencode-go');
			expect(two.status).toBe(200);
			expect(await refreshes()).toHaveLength(1);

			// Both tabs got the new token, and the next refresh uses the new refresh token.
			setClock(start + 90 * MIN);
			expect((await site.chat()).status).toBe(200);
			expect((await tab.chat()).status).toBe(200);
			setClock(start + 112 * MIN);
			expect((await site.chat()).status).toBe(200);
			const sent = await refreshes();
			expect(sent).toHaveLength(2);
			expect(sent[1]?.refresh_token).not.toBe(sent[0]?.refresh_token);
		});

		test('a request that still carries the old cookie shares the same refresh', async () => {
			setClock(start + 56 * MIN);
			const late = site.copy();
			await site.accounts();
			expect((await late.accounts()).account).not.toBeNull();
			expect((await late.chat()).status).toBe(200);
			expect(await refreshes()).toHaveLength(1);
		});

		test('a refresh does not make the account live longer than 12 hours', async () => {
			for (let at = 56; at < 12 * 60; at += 56) {
				setClock(start + at * MIN);
				expect((await site.accounts()).account).not.toBeNull();
			}
			setClock(start + 12 * HOUR);
			expect((await site.accounts()).account).toBeNull();
		});

		test('a refused refresh signs the visitor out and says so', async () => {
			setClock(start + 61 * MIN);
			await fake.scenario({ refresh: 'invalid_grant' });
			const tab = site.copy();
			const sure = async (who: Site) =>
				(await who.call('GET', '/api/accounts?sure=1')).json as object;
			// Another tab may have renewed it a moment ago, so the first answer deletes nothing.
			expect(await site.accounts()).toMatchObject({ account: null, unsure: true });
			expect(accountCookies(site)).toHaveLength(1);
			expect(await sure(site)).toMatchObject({ account: null, ended: 'account_signed_out' });
			expect(accountCookies(site)).toEqual([]);
			// A question says so too, but leaves the cookie: a newer one may be on its way in another reply.
			const answer = await tab.chat();
			expect(answer.error).toMatchObject({ status: 401, code: 'account_signed_out' });
			expect(accountCookies(tab)).toHaveLength(1);
			// The page then asks who is connected, and that ends the account.
			expect(await sure(tab)).toMatchObject({ account: null, ended: 'account_signed_out' });
			expect(accountCookies(tab)).toEqual([]);
		});

		test('a refused refresh changes nothing while the old token still works', async () => {
			setClock(start + 56 * MIN);
			await fake.scenario({ refresh: 'invalid_grant' });
			expect((await site.chat()).status).toBe(200);
			expect((await site.accounts()).account).toMatchObject({ provider: 'opencode-go' });
			expect(accountCookies(site)).toHaveLength(1);
		});

		test('Stop during a refresh does not sign the visitor out', async () => {
			setClock(start + 56 * MIN);
			await fake.scenario({ refreshDelayMs: 150 });
			const stop = new AbortController();
			const asking = site.send('POST', '/api/ai/chat', { json: haggleBody(), signal: stop.signal });
			const failed = expect(asking).rejects.toMatchObject({ name: 'AbortError' });
			await until('the refresh to start', async () => (await refreshes()).length === 1);
			stop.abort();
			await failed;
			// The cookie is still the old one, and its token has died meanwhile.
			setClock(start + 65 * MIN);
			expect((await site.accounts()).account).not.toBeNull();
			expect((await site.chat()).status).toBe(200);
			expect(await refreshes()).toHaveLength(1);
		});

		test('the page is told when to renew, so that no question has to', async () => {
			const at = async () =>
				((await site.accounts()).account as unknown as { renewAt: number }).renewAt;
			expect(Math.abs((await at()) - (start + 55 * MIN))).toBeLessThan(5000);
			setClock((await at()) + 1);
			expect(await at()).toBeGreaterThan(start + 100 * MIN);
			expect(await refreshes()).toHaveLength(1);
		});

		test('an outage during refresh keeps the account', async () => {
			await fake.scenario({ refresh: 'down' });
			setClock(start + 56 * MIN);
			expect((await site.chat()).status).toBe(200); // The old token still has 4 minutes.
			setClock(start + 61 * MIN);
			expect((await site.chat()).error).toMatchObject({
				status: 502,
				code: 'provider_unreachable'
			});
			expect((await site.accounts()).account).toMatchObject({ provider: 'opencode-go' });
			expect(accountCookies(site)).toHaveLength(1);
		});

		test('disconnecting revokes the refresh token', async () => {
			expect((await site.call('DELETE', '/api/accounts')).status).toBe(200);
			const [call] = await fake.calls('/auth/oauth/revoke');
			const body = call?.body as Record<string, string>;
			expect(body).toMatchObject({ client_id: 'quiet-loss', token_type_hint: 'refresh_token' });
			expect(body.token).toMatch(/^fake-refresh-opencode-/);
			expect(accountCookies(site)).toEqual([]);
		});
	});
});

// ---------------------------------------------------------------- C8

/** Follows a ChatGPT sign-in the way a browser would, and returns where the visitor ends up. */
async function signIn(site: Site, back = '/market') {
	const start = await site.call('GET', `/api/accounts/chatgpt/start?back=${back}`);
	expect(start.status).toBe(303);
	const authorize = new URL(start.headers.get('location') ?? '');
	const consent = await fetch(authorize, { redirect: 'manual' });
	expect(consent.status, await consent.text()).toBe(302);
	const callback = new URL(consent.headers.get('location') ?? '');
	const end = await site.call('GET', callback.pathname + callback.search);
	return {
		authorize: Object.fromEntries(authorize.searchParams),
		callback,
		status: end.status,
		location: end.headers.get('location')
	};
}

describe('C8: sign in with ChatGPT', () => {
	test('local mode, from the button to an answer, twice', async () => {
		const { site } = await serve();
		expect((await site.accounts()).ways.chatgpt).toBe('local');

		const first = await signIn(site);
		expect(first.authorize).toMatchObject({
			client_id: 'dynamic_agent_client',
			agent_name_hint: 'Quiet Loss',
			redirect_uri: `${site.address}/api/accounts/chatgpt/callback`,
			resource: 'https://api.openai.com/v1',
			scope: 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct'
		});
		expect(first.authorize.ext_agent_host_id).toMatch(/^urn:uuid:/);
		// The code and the state are out of the address bar again.
		expect([first.status, first.location]).toEqual([303, '/market?chatgpt=done']);
		const { account } = await site.accounts();
		expect(account).toMatchObject({
			provider: 'chatgpt',
			kind: 'sso',
			model: { id: 'gpt-6.2-mini' }
		});
		expect(JSON.stringify(account)).not.toMatch(/Fixture Visitor|fixture\.invalid/);

		const answer = await site.chat();
		expect(answer.status).toBe(200);
		const [call] = await fake.chats();
		expect(call?.body).toMatchObject({ store: false, stream: true });
		expect(call?.body).not.toHaveProperty('max_output_tokens');
		expect(JSON.stringify((call?.body as { input: unknown }).input)).not.toContain('"system"');

		await site.call('DELETE', '/api/accounts');
		const [revoked] = await fake.calls('/oauth/revoke');
		const issued = first.callback.searchParams.get('client_id');
		expect(revoked?.body).toMatchObject({ client_id: issued, token_type_hint: 'refresh_token' });
		expect(accountCookies(site)).toEqual([]);

		// The next sign-in is the same install and the same issued client, without a name.
		const second = await signIn(site, '/talk-down');
		expect(second.authorize.client_id).toBe(issued);
		expect(second.authorize.ext_agent_host_id).toBe(first.authorize.ext_agent_host_id);
		expect(second.authorize).not.toHaveProperty('agent_name_hint');
		expect(second.location).toBe('/talk-down?chatgpt=done');
		for (const name of ['state', 'nonce', 'code_challenge'])
			expect(second.authorize[name]).not.toBe(first.authorize[name]);
	});

	test('the token is refreshed with the issued client id', async () => {
		const start = Date.now();
		setClock(start);
		const { site } = await serve();
		const { callback } = await signIn(site);
		setClock(start + 56 * 60_000);
		await Promise.all([site.accounts(), site.copy().call('GET', '/api/ai/models')]);
		const bodies = (await fake.calls('/oauth/token')).map((c) => c.body as Record<string, string>);
		expect(bodies.map((b) => b.grant_type)).toEqual(['authorization_code', 'refresh_token']);
		expect(bodies[1]?.client_id).toBe(callback.searchParams.get('client_id'));
		expect(bodies[1]).not.toHaveProperty('scope');
		setClock(start + 80 * 60_000);
		expect((await site.chat()).status).toBe(200);
	});

	test('from localhost, the visitor is moved to 127.0.0.1 first', async () => {
		const { site } = await serve({}, 'http://localhost:5173');
		expect((await site.accounts()).ways.chatgpt).toBe('local-move');
		const reply = await site.call('GET', '/api/accounts/chatgpt/start?back=/market');
		expect(reply.headers.get('location')).toBe(
			'http://127.0.0.1:5173/api/accounts/chatgpt/start?back=/market'
		);
		expect(site.jar.size).toBe(0);
	});

	const HOSTED = {
		CHATGPT_HOSTED_APPROVED: 'true',
		OPENAI_SIWC_CLIENT_ID: 'siwc_fixture',
		OPENAI_SIWC_CLIENT_SECRET: 'FIXTURE: a hosted/secret+'
	};
	const hosted = {
		clientId: HOSTED.OPENAI_SIWC_CLIENT_ID,
		secret: HOSTED.OPENAI_SIWC_CLIENT_SECRET
	};

	test('hosted mode, approved: the site’s own client, proven at every step', async () => {
		const start = Date.now();
		setClock(start);
		const { site } = await serve(HOSTED, 'https://quiet-loss.test');
		await fake.scenario({ hosted });
		expect((await site.accounts()).ways.chatgpt).toBe('hosted');
		const { authorize, location } = await signIn(site);
		expect(authorize).toMatchObject({
			client_id: 'siwc_fixture',
			redirect_uri: 'https://quiet-loss.test/api/accounts/chatgpt/callback'
		});
		expect(authorize).not.toHaveProperty('agent_name_hint');
		expect(authorize).not.toHaveProperty('ext_agent_host_id');
		expect(location).toBe('/market?chatgpt=done');
		expect((await site.chat()).status).toBe(200);

		setClock(start + 56 * 60_000);
		expect((await site.accounts()).account?.provider).toBe('chatgpt');
		expect((await fake.calls('/oauth/token')).map((call) => call.status)).toEqual([200, 200]);
		expect(site.transcript.join('\n')).not.toContain(hosted.secret);
	});

	test('hosted mode: disconnecting proves the client too, or the token stays alive', async () => {
		// RFC 7009 section 2.1: a client with a secret must authenticate when it revokes.
		const { site } = await serve(HOSTED, 'https://quiet-loss.test');
		await fake.scenario({ hosted });
		await signIn(site);
		await site.call('DELETE', '/api/accounts');
		expect((await fake.calls('/oauth/revoke')).map((call) => call.status)).toEqual([200]);
	});

	test.each<[string, Record<string, string>, string]>([
		['not approved', { ...HOSTED, CHATGPT_HOSTED_APPROVED: 'false' }, 'https://quiet-loss.test'],
		['approval left empty', { ...HOSTED, CHATGPT_HOSTED_APPROVED: '' }, 'https://quiet-loss.test'],
		[
			'approved without a client id',
			{ ...HOSTED, OPENAI_SIWC_CLIENT_ID: '' },
			'https://quiet-loss.test'
		],
		['local mode on Vercel', { VERCEL: '1' }, 'http://127.0.0.1:5173'],
		['localhost on Vercel', { VERCEL: '1' }, 'http://localhost:5173']
	])('%s: the panel with other ways, and no request to OpenAI', async (_, env, origin) => {
		const { site } = await serve(env, origin);
		expect((await site.accounts()).ways.chatgpt).toBe('ways');
		const start = await site.call('GET', '/api/accounts/chatgpt/start?back=/market');
		expect([start.status, start.headers.get('location')]).toEqual([303, '/market?chatgpt=ways']);
		const callback = await site.call('GET', '/api/accounts/chatgpt/callback?code=c&state=s');
		expect(callback.headers.get('location')).toBe('/talk-down?chatgpt=expired');
		expect(site.jar.size).toBe(0);
		expect(await fake.log()).toEqual([]);
	});

	test.each<[string, Parameters<Fake['scenario']>[0]['chatgpt'], string]>([
		['the visitor says no', { deny: true }, 'denied'],
		['another state', { state: 'someone-elses-state' }, 'unexpected'],
		[
			'a missing chatgpt.tokens.use.direct',
			{ scope: 'openid profile email offline_access' },
			'no_answers'
		],
		['another nonce', { nonce: 'replayed' }, 'unexpected'],
		['another audience', { audience: 'oaiapp_someone_else' }, 'unexpected'],
		['another issuer', { issuer: 'https://auth.example.invalid' }, 'unexpected'],
		['an identity token that has expired', { idTokenLifeSeconds: -120 }, 'unexpected'],
		['a signature of another key', { signature: 'wrong-key' }, 'unexpected'],
		['no signature', { signature: 'none' }, 'unexpected'],
		['no issued client id', { clientId: null }, 'unexpected'],
		['the entry client id handed back', { clientId: 'dynamic_agent_client' }, 'unexpected']
	])('refused: %s', async (_, chatgpt, outcome) => {
		const { site } = await serve();
		await fake.scenario({ chatgpt });
		expect((await signIn(site)).location).toBe(`/market?chatgpt=${outcome}`);
		expect(accountCookies(site)).toEqual([]);
		expect((await site.accounts()).account).toBeNull();
	});

	test('a wrong state or a denial never reaches the token service', async () => {
		const { site } = await serve();
		for (const chatgpt of [{ state: 'someone-elses-state' }, { deny: true }]) {
			await fake.scenario({ chatgpt });
			await signIn(site);
		}
		expect(await fake.calls('/oauth/token')).toEqual([]);
	});

	test('a later sign-in must not swap the client id', async () => {
		const { site } = await serve();
		await signIn(site);
		await site.call('DELETE', '/api/accounts');
		await fake.scenario({ chatgpt: { clientId: 'oaiapp_someone_else' } });
		expect((await signIn(site)).location).toBe('/market?chatgpt=unexpected');
		expect(accountCookies(site)).toEqual([]);
		// The other account is not locked out: the next try starts like a first sign-in.
		await fake.scenario({ chatgpt: {} });
		const again = await signIn(site);
		expect(again.authorize.client_id).toBe('dynamic_agent_client');
		expect(again.location).toBe('/market?chatgpt=done');
	});

	test('a callback works once, for ten minutes, and only in the browser that started it', async () => {
		const start = Date.now();
		setClock(start);
		const { site } = await serve();
		const { callback } = await signIn(site);
		const path = callback.pathname + callback.search;
		const expired = '/talk-down?chatgpt=expired';
		expect((await site.call('GET', path)).headers.get('location')).toBe(expired);
		expect((await new Site(site.address).call('GET', path)).headers.get('location')).toBe(expired);

		await site.call('GET', '/api/accounts/chatgpt/start');
		setClock(start + 601_000);
		expect((await site.call('GET', path)).headers.get('location')).toBe(expired);
	});

	test('the way back is one of our own pages', async () => {
		const { site } = await serve({ VERCEL: '1' });
		for (const back of ['//example.invalid', 'https://example.invalid', '/api/accounts', '/lab/x'])
			expect(
				(
					await site.call('GET', `/api/accounts/chatgpt/start?back=${encodeURIComponent(back)}`)
				).headers.get('location')
			).toBe('/talk-down?chatgpt=ways');
		const guide = await site.call('GET', '/api/accounts/chatgpt/start?back=/how-to-play');
		expect(guide.headers.get('location')).toBe('/how-to-play?chatgpt=ways');
	});
});

// ---------------------------------------------------------------- C5

test('C5: a full visit leaves the key in no reply and no log, and only sealed in the cookie', async () => {
	const { site } = await serve();
	const key = fakeKey('ok', 'very-recognisable');
	await site.connect('opencode-go', key);
	await site.accounts();
	await site.call('GET', '/api/ai/models');
	await site.call('PUT', '/api/ai/model', { json: { model: 'hy4' } });
	await site.chat();
	await fake.scenario({ keys: { [key]: '401' } });
	await site.chat(); // The fake quotes the key in its error, as a careless provider might.
	await site.call('DELETE', '/api/accounts');

	// The provider did receive it, so the search below looks for the right text.
	expect(JSON.stringify(await fake.log())).toContain(key);
	const said = [...site.transcript, ...printed].join('\n');
	for (const form of [key, encodeURIComponent(key), Buffer.from(key).toString('base64')])
		expect(said).not.toContain(form);
	expect(site.transcript.length).toBeGreaterThan(12);
	expect(printed.length).toBeGreaterThan(1);
});
