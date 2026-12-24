// Shared by the Vitest route tests and the Playwright tests. No test framework is imported here.
import {
	LAB_RULES,
	negotiatorPrompt,
	stateLine,
	STYLE_LINES,
	turnMessage,
	type Side
} from '@quiet-loss/engine';
import type { Kind, LogEntry, Scenario } from './fake-providers.ts';
import { Sealer } from '../src/lib/server/seal.ts';

// ---------------------------------------------------------------- the fake providers

/** Talks to the control routes of e2e/fake-providers.ts. */
export class Fake {
	readonly origin: string;
	constructor(origin: string) {
		this.origin = origin;
	}
	async #post(path: string, body: object): Promise<void> {
		const response = await fetch(`${this.origin}${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		if (!response.ok) throw new Error(`${path} answered ${response.status}`);
		await response.arrayBuffer();
	}
	reset = () => this.#post('/__reset', {});
	scenario = (next: Partial<Scenario>) => this.#post('/__scenario', next);
	log = async () => (await (await fetch(`${this.origin}/__log`)).json()) as LogEntry[];
	/** Requests whose host and path contain `part`. */
	calls = async (part: string) =>
		(await this.log()).filter((entry) => `${entry.host}${entry.path}`.includes(part));
	/** Questions to a model, whatever the provider calls that route. */
	chats = async () =>
		(await this.log()).filter((entry) => /\/(completions|responses|messages)$/.test(entry.path));
}

let keys = 0;
/** A key that makes the fake server behave as `kind`. Never the same one twice. */
export const fakeKey = (kind: Kind, label = 'key'): string =>
	`fake-${kind}-${label}-${++keys}-${crypto.randomUUID().slice(0, 13)}`;

/** Everything in a text that looks like a key, token or code of the fake server. */
export const secretsIn = (text: string): string[] => [
	...new Set(
		text.match(/fake-(?:ok|\d{3}|slow|cut|late|gone|hang|refresh|device|code)-[\w-]{8,}/g) ?? []
	)
];

// ---------------------------------------------------------------- the site

export interface Reply {
	status: number;
	headers: Headers;
	text: string;
	/** The parsed body, or null when it is not JSON. */
	json: unknown;
}
export interface Line {
	event?: { kind: 'start' | 'text'; delta?: string; providerName?: string; model?: string };
	result?: {
		message: { role: string; content: string; toolCalls?: { id: string; name: string }[] };
		finishReason: string;
		model: string;
		usage?: { inputTokens: number; outputTokens: number; cachedInputTokens: number };
		meta: Record<string, number | null>;
	};
	error?: { status: number; code: string; message: string };
}
interface SendOptions {
	json?: unknown;
	body?: string;
	/** null sends no Origin at all. Left out, it is the site's own. */
	origin?: string | null;
	signal?: AbortSignal;
}

/** A browser reduced to what matters here: cookies, an Origin header and no automatic redirects. */
export class Site {
	readonly jar = new Map<string, string>();
	/** Everything the site ever sent back through call(), headers included. */
	readonly transcript: string[] = [];
	readonly address: string;
	readonly origin: string;

	/** `origin` differs from `address` when the site believes it is behind an https proxy. */
	constructor(address: string, origin = address) {
		this.address = address;
		this.origin = origin;
	}

	/** Another visitor, or the same one in an older tab, starting with the same cookies. */
	copy(): Site {
		const site = new Site(this.address, this.origin);
		for (const [name, value] of this.jar) site.jar.set(name, value);
		return site;
	}

	/** Sends a request and keeps the cookies. The body is left unread, for streams. */
	async send(method: string, path: string, options: SendOptions = {}): Promise<Response> {
		const headers = new Headers();
		const origin = options.origin === undefined ? this.origin : options.origin;
		if (origin !== null && method !== 'GET') headers.set('origin', origin);
		if (this.jar.size)
			headers.set('cookie', [...this.jar].map(([name, value]) => `${name}=${value}`).join('; '));
		const body = options.json === undefined ? options.body : JSON.stringify(options.json);
		if (body !== undefined) headers.set('content-type', 'application/json');
		const response = await fetch(`${this.address}${path}`, {
			method,
			headers,
			body: body ?? null,
			redirect: 'manual',
			signal: options.signal ?? null
		});
		for (const line of response.headers.getSetCookie()) {
			const [pair = '', ...attributes] = line.split(';').map((part) => part.trim());
			const name = pair.slice(0, pair.indexOf('='));
			const value = pair.slice(pair.indexOf('=') + 1);
			if (!value || attributes.some((a) => /^max-age=0$/i.test(a))) this.jar.delete(name);
			else this.jar.set(name, value);
		}
		return response;
	}

	async call(method: string, path: string, options: SendOptions = {}): Promise<Reply> {
		const response = await this.send(method, path, options);
		const text = await response.text();
		this.transcript.push(JSON.stringify([...response.headers]), text);
		let json: unknown = null;
		try {
			json = JSON.parse(text);
		} catch {
			// Not every reply is JSON.
		}
		return { status: response.status, headers: response.headers, text, json };
	}

	connect = (provider: string, key: string) =>
		this.call('POST', '/api/accounts/key', { json: { provider, key } });

	accounts = async () =>
		(await this.call('GET', '/api/accounts')).json as {
			account: {
				provider: string;
				providerName: string;
				kind: string;
				model: { id: string; name: string } | null;
				replaced: string | null;
			} | null;
			ways: { enabled: boolean; chatgpt: string; keyPages: Record<string, string | null> };
			ended?: string;
		};

	/** One whole answer. `error` is the failure, whether it came as a status or inside the stream. */
	async chat(body: object = haggleBody()): Promise<{
		status: number;
		lines: Line[];
		text: string;
		result: Line['result'];
		error: Line['error'];
	}> {
		const reply = await this.call('POST', '/api/ai/chat', { json: body });
		const streamed = reply.headers.get('content-type')?.includes('ndjson') ?? false;
		const lines = streamed
			? reply.text
					.split('\n')
					.filter(Boolean)
					.map((line) => JSON.parse(line) as Line)
			: [reply.json as Line];
		return {
			status: reply.status,
			lines,
			text: lines.map((line) => line.event?.delta ?? '').join(''),
			result: lines.find((line) => line.result)?.result,
			error: lines.find((line) => line.error)?.error
		};
	}

	/** Reads an answer and stops as soon as `enough` says so, the way the Stop button does. */
	async chatUntil(enough: (text: string) => boolean, body: object = haggleBody()): Promise<string> {
		const stop = new AbortController();
		const response = await this.send('POST', '/api/ai/chat', { json: body, signal: stop.signal });
		if (!response.body) throw new Error('No answer to stop');
		const reader = response.body.getReader();
		const decoder = new TextDecoder();
		let raw = '';
		let text = '';
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			raw += decoder.decode(value, { stream: true });
			text = raw
				.split('\n')
				.slice(0, -1)
				// The reply opens with an empty line.
				.filter(Boolean)
				.map((line) => (JSON.parse(line) as Line).event?.delta ?? '')
				.join('');
			if (enough(text)) {
				stop.abort();
				return text;
			}
		}
		throw new Error(`The answer ended before it could be stopped: ${text}`);
	}
}

// ---------------------------------------------------------------- questions

const ITEM = { name: 'FIXTURE teapot', description: 'A made-up teapot with a small chip.' };

/** One turn of a negotiation, worded by the engine itself. */
export function haggleBody(
	over: {
		side?: Side;
		limit?: number;
		turn?: number;
		theirs?: number | null;
		mine?: number | null;
		conversation?: string;
		maxTokens?: number;
	} = {}
) {
	const { side = 'seller', limit = 40, turn = 1, theirs = null, mine = null } = over;
	const opening = theirs === null && mine === null;
	return {
		messages: [
			{
				role: 'system',
				content: negotiatorPrompt({ side, item: ITEM, limit, styleLine: STYLE_LINES.neutral })
			},
			{
				role: 'user',
				content: turnMessage({
					turn,
					maxTurns: 4,
					state: stateLine({ mine, theirs, side, turn, maxTurns: 4, opening }),
					theirSay: opening ? null : 'FIXTURE: is that your best?'
				})
			}
		],
		options: {
			maxTokens: over.maxTokens ?? 700,
			responseFormat: { type: 'json', schema: { type: 'object' }, name: 'move', strict: true }
		},
		conversation: over.conversation ?? 'fixture-deal-1-seller'
	};
}

/** A question to Ask the Lab. The SDK wraps our rules in a mark of its own, so this does too. */
export const labBody = () => ({
	messages: [
		{ role: 'system', content: `[mark-3f2a]\n${LAB_RULES}\n[/mark-3f2a]` },
		{ role: 'user', content: 'FIXTURE: what did you find?' }
	],
	tools: [
		{
			name: 'list_findings',
			description: 'Lists the findings.',
			inputSchema: { type: 'object', properties: {} }
		}
	],
	options: { maxTokens: 700 },
	conversation: 'fixture-lab-1'
});

// ---------------------------------------------------------------- cookies made by hand

export interface AccountLike {
	provider: 'opencode-go' | 'openai' | 'chatgpt' | 'gemini' | 'anthropic';
	secret: string;
	kind?: 'key' | 'sso';
	model?: string | null;
	createdAt?: number;
	refresh?: string;
	expiresAt?: number;
	clientId?: string;
}

/**
 * Puts a sealed account straight into the cookie jar. It reaches states the site itself never
 * hands out (a dead key, an old cookie), and does not count as an attempt to connect.
 */
export function plant(site: Site, secret: string, account: AccountLike): void {
	const sealed = new Sealer(secret, 'account').seal({
		id: crypto.randomUUID(),
		kind: 'key',
		model: null,
		createdAt: Date.now(),
		...account
	});
	const name = site.origin.startsWith('https:') ? '__Host-ql_account' : 'ql_account';
	for (let i = 0; i * 3500 < sealed.length; i++)
		site.jar.set(`${name}.${i}`, sealed.slice(i * 3500, (i + 1) * 3500));
}

export async function until(what: string, done: () => Promise<boolean>, ms = 5000): Promise<void> {
	const end = performance.now() + ms;
	while (!(await done())) {
		if (performance.now() > end) throw new Error(`Waited too long for: ${what}`);
		await new Promise((next) => setTimeout(next, 20));
	}
}

// ---------------------------------------------------------------- Playwright only

export const SITE = 'http://127.0.0.1:4173';
export const FAKE = 'http://127.0.0.1:4199';
/** Standard output and errors of the preview server. Relative to apps/web. */
export const SERVER_LOG = 'test-results/server.log';

/** Made by playwright.config.ts, new for every run. */
export function cookieSecret(): string {
	const secret = process.env.QL_E2E_COOKIE_SECRET;
	if (!secret) throw new Error('QL_E2E_COOKIE_SECRET is missing. Run this through Playwright.');
	return secret;
}
