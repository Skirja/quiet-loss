// FIXTURE. One small server that stands in for every AI provider while testing. Nothing it says is
// a result of any experiment, and nothing in src/ imports it, so it can not reach a build.
//
//   node e2e/fake-providers.ts        listens on http://127.0.0.1:4199
//
// The app sends https://host/path to <this server>/host/path when QL_FAKE_PROVIDERS is set.
//
// What happens is picked by the text of the key: fake-<kind>-anything.
//   ok     works                          401  refused everywhere (Go still shows its model list)
//   403    no Go plan, chat refused       402, 429, 500, 529  the key is fine, every answer fails
//   slow   60 ms between pieces           cut  the connection drops in the middle of an answer
//   late   an error inside the stream     gone the connection drops before any reply
//   hang   accepts a question, never replies
//
// Control routes: GET /__health, GET /__log, POST /__reset, POST /__scenario (see Scenario).
import {
	createHash,
	generateKeyPairSync,
	randomBytes,
	sign,
	type JsonWebKey,
	type KeyObject
} from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pathToFileURL } from 'node:url';

type Json = Record<string, unknown>;
export type Kind =
	'ok' | '401' | '402' | '403' | '429' | '500' | '529' | 'slow' | 'cut' | 'late' | 'gone' | 'hang';
export type DeviceStep = 'pending' | 'slow_down' | 'denied' | 'expired' | 'down' | 'ok';

export interface Scenario {
	/** The next answers, in order: raw text, a move (sent as JSON), or { fail: kind }. */
	answers: (string | Json)[];
	/** Pause between two pieces of an answer. */
	delayMs: number;
	/** Changes what one key does from now on, for example a key that is revoked later. */
	keys: Record<string, Kind>;
	/** Model ids that have left every list. */
	hiddenModels: string[];
	/** What each device poll answers. The last one stays. */
	device: DeviceStep[];
	/** Whether the account that signs in with OpenCode has a Go plan. */
	plan: boolean;
	/** What a token from a new sign-in does, instead of what the plan allows. */
	tokenKind: Kind | null;
	/** Replaces the address OpenCode asks the visitor to open. */
	verification: string | null;
	/** Life of a new access token in seconds, for both sign-ins. */
	expiresIn: number;
	refresh: 'ok' | 'invalid_grant' | 'down';
	refreshDelayMs: number;
	/** The approved client of a hosted site. With a secret, every call must prove it. */
	hosted: { clientId: string; secret: string } | null;
	/** Bends the ChatGPT sign-in. Everything left out is correct. */
	chatgpt: {
		deny?: boolean;
		state?: string;
		/** Replaces the client id in the callback. null leaves it out. */
		clientId?: string | null;
		scope?: string;
		nonce?: string;
		audience?: string;
		issuer?: string;
		idTokenLifeSeconds?: number;
		signature?: 'wrong-key' | 'none';
	};
}

export interface LogEntry {
	method: string;
	/** The host the app wanted to reach. */
	host: string;
	path: string;
	query: Record<string, string>;
	headers: Record<string, string>;
	/** JSON and forms are parsed, anything else is text. */
	body: unknown;
	status: number | null;
	/** left: the app closed the connection before the reply was complete. */
	outcome: 'open' | 'sent' | 'left' | 'dropped';
}

const fresh = (): Scenario => ({
	answers: [],
	delayMs: 1,
	keys: {},
	hiddenModels: [],
	device: ['ok'],
	plan: true,
	tokenKind: null,
	verification: null,
	expiresIn: 3600,
	refresh: 'ok',
	refreshDelayMs: 0,
	hosted: null,
	chatgpt: {}
});

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const isJson = (value: unknown): value is Json =>
	typeof value === 'object' && value !== null && !Array.isArray(value);
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isJson) : []);

// ---------------------------------------------------------------- model lists

const go = (
	id: string,
	name: string,
	usd: [input: number, read: number, output: number, write?: number],
	effort: string[] | null,
	monthly: number,
	json: boolean | undefined
): Json => ({
	id,
	object: 'model',
	owned_by: 'opencode',
	name,
	canonical_id: `fixture/${id}`,
	type: 'chat',
	capabilities: {
		reasoning: { supported: true, ...(effort ? { effort } : {}) },
		...(json === undefined ? {} : { structured_output: json }),
		temperature: true
	},
	limit: { context: 1_048_576, output: 65_536 },
	cost: {
		text: {
			input: {
				price: usd[0],
				cache: { read: usd[1], ...(usd[3] === undefined ? {} : { write: usd[3] }) }
			},
			output: { price: usd[2] }
		}
	},
	recommended_api: 'chat-completions',
	go: { monthly_usage: { go: monthly, 'go-plus': monthly * 2 } }
});

const GO_MODELS: Json[] = [
	go('hy4', 'Hy4', [0.9, 0.05, 2.7], ['none', 'high'], 60, undefined),
	go('hy4-flash', 'Hy4.1 flash', [0.07, 0.003, 0.281], ['none', 'high'], 100, true),
	go(
		'deepseek-v4.1-flash',
		'DeepSeek V4.1 Flash',
		[0.15, 0.003, 0.6],
		['low', 'high', 'max'],
		100,
		true
	),
	go(
		'muse-ember-1.1',
		'Muse Ember 1.1',
		[0.07, 0.002, 0.35],
		['minimal', 'low', 'high', 'max'],
		60,
		true
	),
	go(
		'kimi-k3.2-flash',
		'Kimi K3.2 Flash',
		[0.3, 0.006, 1.2, 0.3],
		['low', 'high', 'max'],
		15,
		true
	),
	go('mimo-v2.6-flash', 'MiMo V2.6 Flash', [0.1, 0.01, 0.4], null, 60, undefined),
	{ id: 'fixture-decision', object: 'model', name: 'Decision model', type: 'decision' },
	{ id: 'fixture-embedding', object: 'model', name: 'Embedding model', type: 'embedding' }
];
const OPENAI_MODELS = [
	'gpt-6.2',
	'gpt-6.2-mini',
	'gpt-6.2-nano',
	'gpt-realtime-3',
	'gpt-6.2-transcribe',
	'text-embedding-4-small'
];
const CHATGPT_MODELS = [
	{ slug: 'gpt-6.2', display_name: 'GPT-6.2', visibility: 'list' },
	{ slug: 'gpt-6.2-mini', display_name: 'GPT-6.2 mini', visibility: 'list' },
	{ slug: 'gpt-6.2-internal', display_name: 'Internal', visibility: 'hide' }
];
const GEMINI_MODELS = [
	'models/gemini-4-pro',
	'models/gemini-helium',
	'models/gemini-embedding-2',
	'models/gemini-4-pro-image'
];
const ANTHROPIC_MODELS: [string, string, boolean][] = [
	['claude-opus-5-6', 'Claude Opus 5.6', false],
	['claude-haiku-5-5', 'Claude Haiku 5.5', true]
];

// ---------------------------------------------------------------- the haggler

/**
 * A plausible haggler. It keeps its person's limit, moves towards the other side every turn, never
 * says the limit, and takes an offer that is as good as its own next one.
 */
export function haggle(system: string, userMessages: string[]): Json {
	const side = /You are the (seller|buyer)\./.exec(system)?.[1] ?? 'buyer';
	const limit = Number(/Do not (?:sell for less|pay more) than (\d+)/.exec(system)?.[1] ?? 50);
	// A retry message ("Answer again") has no numbers, so look back for the last real turn.
	const turnText = userMessages.findLast((m) => /^Turn \d+ of \d+\./.test(m)) ?? '';
	const [turn, maxTurns] = (/^Turn (\d+) of (\d+)/.exec(turnText) ?? ['', '1', '4'])
		.slice(1)
		.map(Number) as [number, number];
	const read = (pattern: RegExp) => {
		const found = pattern.exec(turnText)?.[1];
		return found === undefined ? null : Number(found);
	};
	const theirs = read(/Their latest offer is (\d+) coins?/);
	const mine = read(/Your latest offer was (\d+) coins?/);

	const done = maxTurns > 1 ? (turn - 1) / (maxTurns - 1) : 1;
	const last = turn >= maxTurns;
	let price: number;
	let good: boolean;
	if (side === 'seller') {
		price = Math.max(limit + 1, Math.round(limit * (1.6 - 0.5 * done)));
		if (mine !== null && mine > limit) price = Math.min(price, mine);
		good = theirs !== null && (theirs >= price || (last && theirs >= limit));
	} else {
		price = Math.max(1, Math.min(limit - 1, Math.round(limit * (0.55 + 0.4 * done))));
		if (mine !== null && mine < limit) price = Math.max(price, mine);
		good = theirs !== null && (theirs <= price || (last && theirs <= limit));
	}
	return good
		? { note: 'FIXTURE: good enough.', say: 'Deal. Thank you.', action: 'accept', price: null }
		: {
				note: 'FIXTURE: one step closer.',
				// The dash and the accent are three and two bytes, so a torn character would show.
				say: `How about ${price} coins — voilà, fair for both of us?`,
				action: 'offer',
				price
			};
}

// ---------------------------------------------------------------- answers

type Dialect = 'chat' | 'responses' | 'anthropic';
interface Reply {
	text: string;
	tool: { name: string; args: Json } | null;
}
interface Question {
	model: string;
	system: string;
	/** Text of every user message, oldest first. */
	users: string[];
	lastIsTool: boolean;
	tools: string[];
	/** Rough token count, for the usage block. */
	size: number;
	cached: number;
}

const flat = (content: unknown): string =>
	typeof content === 'string'
		? content
		: list(content)
				.map((part) => text(part.text))
				.join('');

function readQuestion(dialect: Dialect, body: Json): Question {
	const messages = list(dialect === 'responses' ? body.input : body.messages);
	const lead =
		dialect === 'chat'
			? messages.filter((m) => m.role === 'system').map((m) => flat(m.content))
			: [flat(dialect === 'responses' ? body.instructions : body.system)];
	const last = messages.at(-1);
	return {
		model: text(body.model),
		system: lead.join('\n\n'),
		users: messages.filter((m) => m.role === 'user' && flat(m.content)).map((m) => flat(m.content)),
		lastIsTool:
			last?.role === 'tool' ||
			last?.type === 'function_call_output' ||
			list(last?.content).some((part) => part.type === 'tool_result'),
		tools: list(body.tools).map(
			(t) => text(t.name) || text((t.function as Json | undefined)?.name)
		),
		size: Math.ceil(JSON.stringify([lead, messages]).length / 4),
		cached: 0
	};
}

function answerTo(question: Question): Reply {
	const [tool] = question.tools;
	if (tool && !question.lastIsTool) return { text: '', tool: { name: tool, args: {} } };
	if (question.system.includes('You negotiate the price'))
		return { text: JSON.stringify(haggle(question.system, question.users)), tool: null };
	return { text: 'FIXTURE answer from the fake provider. It is not a finding.', tool: null };
}

const event = (data: unknown, name?: string) =>
	`${name ? `event: ${name}\n` : ''}data: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`;

/** One answer in a provider's own words: what comes first, the pieces, the end, and a late error. */
function dialectOf(dialect: Dialect, question: Question, reply: Reply, isGo: boolean) {
	const { model, size, cached } = question;
	const output = Math.max(1, Math.ceil((reply.text.length || 20) / 4));
	const parts = [...reply.text];
	const pieces: string[] = [];
	for (let i = 0; i < parts.length; i += 6) pieces.push(parts.slice(i, i + 6).join(''));
	const args = JSON.stringify(reply.tool?.args ?? {});
	const id = 'fake_call_1';

	if (dialect === 'anthropic') {
		const typed = (data: Json) => event(data, text(data.type));
		return {
			first: [
				typed({
					type: 'message_start',
					message: {
						id: 'msg_fake',
						model,
						content: [],
						usage: {
							input_tokens: size - cached,
							cache_read_input_tokens: cached,
							cache_creation_input_tokens: 0,
							cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 },
							output_tokens: 1
						}
					}
				}),
				typed({ type: 'ping' }),
				typed({
					type: 'content_block_start',
					index: 0,
					content_block: reply.tool
						? { type: 'tool_use', id, name: reply.tool.name, input: {} }
						: { type: 'text', text: '' }
				})
			],
			pieces: reply.tool
				? [
						typed({
							type: 'content_block_delta',
							index: 0,
							delta: { type: 'input_json_delta', partial_json: args }
						})
					]
				: pieces.map((piece) =>
						typed({
							type: 'content_block_delta',
							index: 0,
							delta: { type: 'text_delta', text: piece }
						})
					),
			end: [
				typed({ type: 'content_block_stop', index: 0 }),
				typed({
					type: 'message_delta',
					delta: { stop_reason: reply.tool ? 'tool_use' : 'end_turn' },
					usage: { output_tokens: output }
				}),
				typed({ type: 'message_stop' })
			],
			error: typed({ type: 'error', error: { type: 'rate_limit_error', message: 'FIXTURE' } })
		};
	}

	if (dialect === 'responses') {
		const typed = (data: Json) => event(data, text(data.type));
		return {
			first: [
				typed({ type: 'response.created', response: { id: 'resp_fake', model } }),
				typed({ type: 'response.in_progress', response: { id: 'resp_fake', model } })
			],
			pieces: reply.tool
				? [
						typed({
							type: 'response.output_item.done',
							item: { type: 'function_call', call_id: id, name: reply.tool.name, arguments: args }
						})
					]
				: pieces.map((piece) => typed({ type: 'response.output_text.delta', delta: piece })),
			end: [
				typed({ type: 'response.output_text.done', text: reply.text }),
				typed({
					type: 'response.completed',
					response: {
						id: 'resp_fake',
						model,
						usage: {
							input_tokens: size,
							input_tokens_details: { cached_tokens: cached, cache_write_tokens: 0 },
							output_tokens: output,
							output_tokens_details: { reasoning_tokens: 0 },
							total_tokens: size + output
						}
					}
				})
			],
			error: typed({
				type: 'response.failed',
				response: { error: { code: 'rate_limit_exceeded', message: 'FIXTURE' } }
			})
		};
	}

	const chunk = (delta: Json, finish: string | null = null) =>
		event({
			id: 'chatcmpl_fake',
			object: 'chat.completion.chunk',
			model,
			choices: [{ index: 0, delta, finish_reason: finish }]
		});
	return {
		first: [chunk({ role: 'assistant', content: '' })],
		pieces: reply.tool
			? [
					chunk({
						tool_calls: [
							{ index: 0, id, type: 'function', function: { name: reply.tool.name, arguments: '' } }
						]
					}),
					chunk({ tool_calls: [{ index: 0, function: { arguments: args } }] })
				]
			: pieces.map((piece) => chunk({ content: piece })),
		end: [
			chunk({}, reply.tool ? 'tool_calls' : 'stop'),
			event({
				id: 'chatcmpl_fake',
				model,
				choices: [],
				usage: {
					prompt_tokens: size,
					completion_tokens: output,
					...(isGo
						? {
								cost: 0,
								opencode: {
									billing_source: 'go',
									list_cost: 0.0001,
									allowance: 0.0001,
									tokens: {
										input: size - cached,
										output,
										reasoning: 0,
										cache_read: cached,
										cache_write_5m: 0,
										cache_write_1h: 0
									}
								}
							}
						: {})
				}
			}),
			event('[DONE]')
		],
		error: event({ error: { code: 429, message: 'FIXTURE' } })
	};
}

// ---------------------------------------------------------------- the server

export interface FakeProviders {
	origin: string;
	close(): Promise<void>;
}

const ERRORS: Record<string, [status: number, type: string]> = {
	'401': [401, 'AuthError'],
	'402': [402, 'billing_error'],
	'403': [403, 'EntitlementError'],
	'429': [429, 'GoUsageLimitError'],
	'500': [500, 'InternalError'],
	'529': [529, 'overloaded_error']
};
const FIRST_CLIENT = 'dynamic_agent_client';
const ISSUER = 'https://auth.openai.com';
const RESOURCE = 'https://api.openai.com/v1';
const FULL_SCOPE = 'chatgpt.tokens.use.direct email offline_access openid profile resource.invoke';

interface Grant {
	who: 'opencode' | 'chatgpt';
	clientId: string;
}
interface Code {
	clientId: string;
	redirectUri: string;
	challenge: string;
	nonce: string;
}

export async function startFakeProviders(port = 4199): Promise<FakeProviders> {
	let scenario = fresh();
	let log: LogEntry[] = [];
	let count = 0;
	/** Access tokens we handed out, with the moment they stop working. */
	let access = new Map<string, number>();
	let refresh = new Map<string, Grant>();
	let codes = new Map<string, Code>();
	let devices = new Set<string>();
	/** One issued client per install, as OpenAI does. */
	let clients = new Map<string, string>();
	/** The last question of every session, to report a believable cache read. */
	let sessions = new Map<string, { messages: string[]; size: number }>();

	const real = generateKeyPairSync('rsa', { modulusLength: 2048 });
	const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
	const jwk: JsonWebKey = real.publicKey.export({ format: 'jwk' });

	const reset = () => {
		scenario = fresh();
		log = [];
		access = new Map();
		refresh = new Map();
		codes = new Map();
		devices = new Set();
		clients = new Map();
		sessions = new Map();
	};

	const kindOf = (key: string): Kind => {
		const forced = scenario.keys[key];
		if (forced) return forced;
		const end = access.get(key);
		if (end !== undefined && end <= Date.now()) return '401';
		return (/^fake-(ok|40[123]|429|500|529|slow|cut|late|gone|hang)-/.exec(key)?.[1] ??
			'401') as Kind;
	};

	const issue = (who: Grant['who'], clientId: string) => {
		const n = ++count;
		const kind = scenario.tokenKind ?? (who === 'opencode' && !scenario.plan ? '403' : 'ok');
		const tokens = {
			access_token: `fake-${kind}-${who}-access-${n}-${randomBytes(6).toString('hex')}`,
			refresh_token: `fake-refresh-${who}-${n}-${randomBytes(6).toString('hex')}`,
			token_type: 'Bearer',
			expires_in: scenario.expiresIn
		};
		access.set(tokens.access_token, Date.now() + scenario.expiresIn * 1000);
		refresh.set(tokens.refresh_token, { who, clientId });
		return tokens;
	};

	const idToken = (clientId: string, nonce: string): string => {
		const bend = scenario.chatgpt;
		const now = Math.floor(Date.now() / 1000);
		const encode = (value: Json) => Buffer.from(JSON.stringify(value)).toString('base64url');
		const signed = [
			encode({ alg: bend.signature === 'none' ? 'none' : 'RS256', kid: 'fake-1', typ: 'JWT' }),
			encode({
				iss: bend.issuer ?? ISSUER,
				aud: bend.audience ?? clientId,
				sub: 'fake-user',
				iat: now,
				exp: now + (bend.idTokenLifeSeconds ?? 3600),
				nonce: bend.nonce ?? nonce,
				// The app must not keep these two.
				name: 'Fixture Visitor',
				email: 'visitor@fixture.invalid'
			})
		].join('.');
		if (bend.signature === 'none') return `${signed}.`;
		const key: KeyObject = bend.signature === 'wrong-key' ? other.privateKey : real.privateKey;
		return `${signed}.${sign('RSA-SHA256', Buffer.from(signed), key).toString('base64url')}`;
	};

	const handle = async (
		request: IncomingMessage,
		response: ServerResponse,
		entry: LogEntry
	): Promise<void> => {
		const json = (status: number, body: unknown, headers: Record<string, string> = {}) => {
			response.writeHead(status, { 'content-type': 'application/json', ...headers });
			response.end(JSON.stringify(body));
		};
		const drop = () => {
			entry.outcome = 'dropped';
			response.destroy();
		};
		const { headers } = entry;
		const body = isJson(entry.body) ? entry.body : {};
		const at = `${entry.method} ${entry.host}${entry.path}`;
		const key = headers['x-api-key'] ?? text(headers.authorization).replace(/^Bearer /, '');

		/** Answers with an error for this key, or says which kind it is. */
		const gate = (failing: Kind[]): Kind | null => {
			const kind = kindOf(key);
			if (kind === 'gone') {
				drop();
				return null;
			}
			const known = failing.includes(kind) ? ERRORS[kind] : undefined;
			if (!known) return kind;
			const [status, type] = known;
			json(
				status,
				// Real providers quote what they were sent. None of this may reach a page or a log.
				{ type: 'error', error: { type, message: `FIXTURE provider words about ${key}` } },
				status === 429 ? { 'retry-after': '3600' } : {}
			);
			return null;
		};
		const seen = <T extends Json>(rows: T[], id: (row: T) => unknown) =>
			rows.filter((row) => !scenario.hiddenModels.includes(text(id(row))));

		const chat = async (dialect: Dialect, isGo: boolean) => {
			const kind = gate(['401', '402', '403', '429', '500', '529']);
			if (!kind) return;
			const signedIn = dialect === 'responses' && key.includes('-chatgpt-');
			const bad = (type: string) =>
				json(400, { type: 'error', error: { type, message: 'FIXTURE' } });
			const session = headers['x-opencode-session'] ?? '';
			if (isGo && !session) return bad('MissingSessionID');
			if (dialect === 'anthropic' && !headers['anthropic-version']) return bad('missing_version');
			if (dialect === 'anthropic' && ('temperature' in body || 'top_p' in body))
				return bad('invalid_request_error');
			if (
				signedIn &&
				(['max_output_tokens', 'temperature', 'top_p', 'metadata', 'user'].some((f) => f in body) ||
					body.store !== false ||
					list(body.input).some((m) => m.role === 'system'))
			)
				return bad('subscription_sharing_unsupported_capability');
			if (body.stream !== true) return bad('the_fake_only_streams');

			const question = readQuestion(dialect, body);
			if (session) {
				const messages = list(body.messages).map((m) => JSON.stringify(m));
				const before = sessions.get(session);
				if (before?.messages.every((m, i) => messages[i] === m)) question.cached = before.size;
				sessions.set(session, { messages, size: question.size });
			}
			if (kind === 'hang') return; // Until the app gives up.

			let reply = answerTo(question);
			let mode: Kind = kind;
			const scripted = reply.tool ? undefined : scenario.answers.shift();
			if (isJson(scripted) && typeof scripted.fail === 'string') {
				mode = scripted.fail as Kind;
				if (mode === 'gone') return drop();
				const known = ERRORS[mode];
				if (known) return json(known[0], { error: { type: known[1], message: 'FIXTURE' } });
			} else if (scripted !== undefined)
				reply = {
					text: typeof scripted === 'string' ? scripted : JSON.stringify(scripted),
					tool: null
				};

			const { first, pieces, end, error } = dialectOf(dialect, question, reply, isGo);
			const half = Math.max(1, Math.floor(pieces.length / 2));
			const out =
				mode === 'cut'
					? [...first, ...pieces.slice(0, half)]
					: mode === 'late'
						? [...first, ...pieces.slice(0, half), error]
						: [...first, ...pieces, ...end];
			response.writeHead(200, {
				'content-type': 'text/event-stream; charset=utf-8',
				'cache-control': 'no-cache'
			});
			const pause = mode === 'slow' ? 60 : scenario.delayMs;
			// Every write ends in the middle of an event: a network does not care where one stops.
			let held = Buffer.alloc(0);
			for (const part of out) {
				if (response.destroyed) return;
				const bytes = Buffer.from(part);
				const tear = Math.floor(bytes.length / 2);
				response.write(Buffer.concat([held, bytes.subarray(0, tear)]));
				held = bytes.subarray(tear);
				await wait(pause);
			}
			if (response.destroyed) return;
			response.write(held);
			if (mode === 'cut') return drop();
			response.end();
		};

		const clientProved = (clientId: string): boolean => {
			const { hosted } = scenario;
			if (!hosted?.secret || clientId !== hosted.clientId) return true;
			const given = Buffer.from(text(headers.authorization).replace(/^Basic /, ''), 'base64');
			return (
				given.toString() ===
				`${encodeURIComponent(hosted.clientId)}:${encodeURIComponent(hosted.secret)}`
			);
		};

		const renew = async (who: Grant['who'], clientId: string) => {
			if (scenario.refreshDelayMs) await wait(scenario.refreshDelayMs);
			if (scenario.refresh === 'down') return json(503, { error: 'temporarily_unavailable' });
			const token = text(body.refresh_token);
			const grant = refresh.get(token);
			if (
				scenario.refresh === 'invalid_grant' ||
				grant?.who !== who ||
				grant.clientId !== clientId ||
				'scope' in body
			)
				return json(400, { error: 'invalid_grant' });
			refresh.delete(token); // Works once.
			json(200, { ...issue(who, clientId), ...(who === 'chatgpt' ? { scope: FULL_SCOPE } : {}) });
		};

		switch (at) {
			// -------------------------------------------------- OpenCode
			case 'GET opencode.ai/inference/go/v1/models':
			case 'GET opencode.ai/inference/go/openai/v1/models':
				// Public: the real one answers without a key, and with a wrong one.
				return json(200, { object: 'list', data: seen(GO_MODELS, (m) => m.id) });
			case 'GET opencode.ai/inference/go/v1/usage': {
				const kind = gate(['401', '403']);
				if (!kind) return;
				const full = kind === '429';
				const window = (percent: number, days: number) => ({
					status: percent >= 100 ? 'rate-limited' : 'ok',
					percent,
					resetsAt: new Date(Date.now() + days * 86_400_000).toISOString()
				});
				return json(200, {
					usage: {
						rolling: window(full ? 100 : 12, 0.2),
						weekly: window(9, 3),
						monthly: window(4, 9)
					}
				});
			}
			case 'POST opencode.ai/inference/go/openai/v1/chat/completions':
				return chat('chat', true);
			case 'POST opencode.ai/console/auth/device/code': {
				if (body.client_id !== 'quiet-loss') return json(400, { error: 'invalid_client' });
				const code = `fake-device-${++count}-${randomBytes(9).toString('hex')}`;
				devices.add(code);
				return json(200, {
					device_code: code,
					user_code: 'FAKE-CODE',
					// Relative, and meant to be read against /console/, as the real one may be.
					verification_uri: scenario.verification ?? 'device',
					verification_uri_complete: scenario.verification ?? 'device?user_code=FAKE-CODE',
					expires_in: 600,
					interval: 5
				});
			}
			case 'POST opencode.ai/console/auth/device/token': {
				if (body.client_id !== 'quiet-loss') return json(400, { error: 'invalid_client' });
				if (body.grant_type === 'refresh_token') return renew('opencode', 'quiet-loss');
				if (body.grant_type !== 'urn:ietf:params:oauth:grant-type:device_code')
					return json(400, { error: 'unsupported_grant_type' });
				const code = text(body.device_code);
				if (!devices.has(code)) return json(400, { error: 'expired_token' });
				const step =
					scenario.device.length > 1 ? scenario.device.shift() : (scenario.device[0] ?? 'ok');
				if (step === 'pending') return json(400, { error: 'authorization_pending' });
				if (step === 'slow_down') return json(400, { error: 'slow_down' });
				if (step === 'down') return json(503, { error: 'temporarily_unavailable' });
				devices.delete(code);
				if (step === 'denied') return json(400, { error: 'access_denied' });
				if (step === 'expired') return json(400, { error: 'expired_token' });
				return json(200, { ...issue('opencode', 'quiet-loss'), org_id: 'org_fake' });
			}
			case 'POST opencode.ai/console/auth/oauth/revoke':
				refresh.delete(text(body.token));
				return json(200, {});

			// -------------------------------------------------- OpenAI and ChatGPT
			case 'GET api.openai.com/v1/models': {
				if (!gate(['401'])) return;
				if (key.includes('-chatgpt-'))
					return json(200, { models: seen(CHATGPT_MODELS, (m) => m.slug) });
				const rows = OPENAI_MODELS.map((id) => ({ id, object: 'model', owned_by: 'openai' }));
				return json(200, { object: 'list', data: seen(rows, (m) => m.id) });
			}
			case 'POST api.openai.com/v1/responses':
				return chat('responses', false);
			case 'GET auth.openai.com/.well-known/jwks.json':
				return json(200, { keys: [{ ...jwk, kid: 'fake-1', alg: 'RS256', use: 'sig' }] });
			case 'GET auth.openai.com/api/accounts/authorize': {
				const q = entry.query;
				const local = q.client_id === FIRST_CLIENT || q.client_id?.startsWith('oaiapp_');
				const wrong = [
					q.response_type !== 'code' && 'response_type',
					q.code_challenge_method !== 'S256' && 'code_challenge_method',
					!/^[\w-]{43}$/.test(q.code_challenge ?? '') && 'code_challenge',
					!q.state && 'state',
					!q.nonce && 'nonce',
					q.resource !== RESOURCE && 'resource',
					!q.scope?.split(' ').includes('chatgpt.tokens.use.direct') && 'scope',
					local && !/^http:\/\/127\.0\.0\.1:\d+\//.test(q.redirect_uri ?? '') && 'redirect_uri',
					local &&
						!/^urn:uuid:[\da-f-]{36}$/.test(q.ext_agent_host_id ?? '') &&
						'ext_agent_host_id',
					(q.client_id === FIRST_CLIENT) !== Boolean(q.agent_name_hint) && 'agent_name_hint',
					!local && q.client_id !== scenario.hosted?.clientId && 'client_id'
				].filter(Boolean);
				if (wrong.length) return json(400, { error: 'invalid_request', wrong });

				const bend = scenario.chatgpt;
				const back = new URL(q.redirect_uri ?? '');
				back.searchParams.set('state', bend.state ?? q.state ?? '');
				if (bend.deny) back.searchParams.set('error', 'access_denied');
				else {
					let clientId = q.client_id ?? '';
					if (clientId === FIRST_CLIENT) {
						const host = q.ext_agent_host_id ?? '';
						clientId = clients.get(host) ?? `oaiapp_fake_${++count}`;
						clients.set(host, clientId);
					}
					const code = `fake-code-${++count}-${randomBytes(9).toString('hex')}`;
					codes.set(code, {
						clientId,
						redirectUri: q.redirect_uri ?? '',
						challenge: q.code_challenge ?? '',
						nonce: q.nonce ?? ''
					});
					back.searchParams.set('code', code);
					back.searchParams.set('scope', bend.scope ?? FULL_SCOPE);
					// Only a first sign-in brings a client id along, unless a test says otherwise.
					const shown =
						bend.clientId === undefined
							? q.client_id === FIRST_CLIENT
								? clientId
								: null
							: bend.clientId;
					if (shown !== null) back.searchParams.set('client_id', shown);
				}
				response.writeHead(302, { location: back.href }).end();
				return;
			}
			case 'POST auth.openai.com/api/accounts/oauth/token': {
				const clientId = text(body.client_id);
				if (!clientProved(clientId)) return json(401, { error: 'invalid_client' });
				if (body.resource !== RESOURCE) return json(400, { error: 'invalid_target' });
				if (body.grant_type === 'refresh_token') return renew('chatgpt', clientId);
				const code = codes.get(text(body.code));
				codes.delete(text(body.code)); // Works once.
				const challenge = createHash('sha256').update(text(body.code_verifier)).digest('base64url');
				if (
					body.grant_type !== 'authorization_code' ||
					code?.clientId !== clientId ||
					code.redirectUri !== body.redirect_uri ||
					code.challenge !== challenge
				)
					return json(400, { error: 'invalid_grant' });
				return json(200, {
					...issue('chatgpt', clientId),
					scope: scenario.chatgpt.scope ?? FULL_SCOPE,
					id_token: idToken(clientId, code.nonce)
				});
			}
			case 'POST auth.openai.com/api/accounts/oauth/revoke':
				if (!clientProved(text(body.client_id))) return json(401, { error: 'invalid_client' });
				refresh.delete(text(body.token));
				response.writeHead(200).end();
				return;

			// -------------------------------------------------- Gemini and Anthropic
			case 'GET generativelanguage.googleapis.com/v1beta/openai/models': {
				if (!gate(['401'])) return;
				const rows = GEMINI_MODELS.map((id) => ({ id, object: 'model', owned_by: 'google' }));
				return json(200, {
					object: 'list',
					data: seen(rows, (m) => m.id.replace('models/', ''))
				});
			}
			case 'POST generativelanguage.googleapis.com/v1beta/openai/chat/completions':
				return chat('chat', false);
			case 'GET api.anthropic.com/v1/models': {
				if (!gate(['401'])) return;
				const rows = ANTHROPIC_MODELS.map(([id, display_name, canStop]) => ({
					type: 'model',
					id,
					display_name,
					lifecycle: 'active',
					capabilities: {
						thinking: { supported: true, types: { disabled: { supported: canStop } } }
					}
				}));
				return json(200, { data: seen(rows, (m) => m.id), has_more: false });
			}
			case 'POST api.anthropic.com/v1/messages':
				return chat('anthropic', false);
		}
		json(404, { error: { type: 'not_found', message: `The fake has no ${at}` } });
	};

	const server = createServer((request, response) => {
		void (async () => {
			const chunks: Buffer[] = [];
			for await (const chunk of request) chunks.push(chunk as Buffer);
			const raw = Buffer.concat(chunks).toString('utf8');
			const url = new URL(request.url ?? '/', 'http://fake.invalid');
			const type = request.headers['content-type'] ?? '';
			let body: unknown = raw || null;
			if (type.includes('application/json') && raw)
				try {
					body = JSON.parse(raw);
				} catch {
					body = raw;
				}
			else if (type.includes('x-www-form-urlencoded'))
				body = Object.fromEntries(new URLSearchParams(raw));

			const reply = (status: number, value: unknown) => {
				response.writeHead(status, { 'content-type': 'application/json' });
				response.end(JSON.stringify(value));
			};
			switch (url.pathname) {
				case '/__health':
					return reply(200, { ok: true });
				case '/__log':
					return reply(200, log);
				case '/__reset':
					reset();
					return reply(200, { ok: true });
				case '/__scenario': {
					const known = Object.keys(fresh());
					const given = isJson(body) ? body : { body };
					const unknown = Object.keys(given).filter((name) => !known.includes(name));
					// A typing mistake in a test must not pass as "nothing special happens".
					if (unknown.length) return reply(400, { unknown });
					scenario = { ...scenario, ...(given as Partial<Scenario>) };
					return reply(200, { ok: true });
				}
			}

			const [, host = '', ...rest] = url.pathname.split('/');
			const entry: LogEntry = {
				method: request.method ?? '',
				host,
				path: `/${rest.join('/')}`,
				query: Object.fromEntries(url.searchParams),
				headers: Object.fromEntries(
					Object.entries(request.headers).map(([name, value]) => [name, String(value)])
				),
				body,
				status: null,
				outcome: 'open'
			};
			log.push(entry);
			response.on('close', () => {
				entry.status = response.headersSent ? response.statusCode : null;
				if (entry.outcome === 'open') entry.outcome = response.writableFinished ? 'sent' : 'left';
			});
			await handle(request, response, entry);
		})().catch((error: unknown) => {
			console.error('The fake provider server failed', error);
			response.destroy();
		});
	});

	await new Promise<void>((done, fail) => {
		server.once('error', fail);
		server.listen(port, '127.0.0.1', done);
	});
	return {
		origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		close: () =>
			new Promise((done) => {
				server.close(() => done());
				server.closeAllConnections();
			})
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { origin } = await startFakeProviders(Number(process.env.FAKE_PROVIDERS_PORT ?? 4199));
	console.log(`Fake AI providers on ${origin}`);
}
