// A short conversation with each of the four cheap models, through the built site: cookie, account
// routes, /api/ai/chat and all. Prints what came back, including zeros and refusals.
import { randomBytes } from 'node:crypto';
import { CHEAP_MODELS } from '@quiet-loss/ai';
import {
	applyTurn,
	createRng,
	getItem,
	newGame,
	Seat,
	STYLE_LINES,
	type Negotiator,
	type Turn
} from '@quiet-loss/engine';
import { takeLanes } from './lib/lab-lock.ts';
import { loadKeys } from './lib/keys.ts';
import { startPreview } from './lib/preview.ts';

const key = loadKeys().OPENCODE_GO_API_KEY;
if (!key) throw new Error('OPENCODE_GO_API_KEY is not in .env.keys');
const giveBack = takeLanes();
const preview = await startPreview({
	ACCOUNT_COOKIE_SECRET: randomBytes(32).toString('hex'),
	QL_FAKE_PROVIDERS: '',
	OPENCODE_GO_API_KEY: ''
}).catch((error: unknown) => {
	giveBack();
	throw error;
});
const SITE = preview.site;

const jar = new Map<string, string>();
async function call(path: string, method = 'GET', body?: object): Promise<Response> {
	const response = await fetch(SITE + path, {
		method,
		headers: {
			origin: SITE,
			cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
			...(body ? { 'content-type': 'application/json' } : {})
		},
		...(body ? { body: JSON.stringify(body) } : {})
	});
	for (const cookie of response.headers.getSetCookie()) {
		const [pair = ''] = cookie.split(';');
		jar.set(pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1));
	}
	return response;
}

interface Result {
	message: { content: string };
	model: string;
	usage?: { inputTokens: number; outputTokens: number; cachedInputTokens: number };
	meta: { cacheRead: number | null; cacheWrite: number | null; reasoning: number | null };
}

const show = (n: number | null | undefined) => String(n ?? 'n/a').padStart(6);

try {
	const connected = await call('/api/accounts/key', 'POST', { provider: 'opencode-go', key });
	if (!connected.ok) throw new Error(`The key was refused: ${connected.status}`);

	const item = getItem('quiet-drum');
	const lines: string[] = [];
	let working = 0;
	for (const model of CHEAP_MODELS) {
		const picked = await call('/api/ai/model', 'PUT', { model });
		if (!picked.ok) {
			lines.push(`${model} not in the list`);
			console.log(`${model.padEnd(22)} not in the provider's list (${picked.status})`);
			continue;
		}
		const conversation = `ql-smoke-${randomBytes(6).toString('hex')}`;
		let turnNo = 0;
		let failed: string | null = null;
		const negotiator: Negotiator = {
			async next(view) {
				const started = performance.now();
				const response = await call('/api/ai/chat', 'POST', {
					messages: view.messages,
					conversation,
					options: { maxTokens: 700, responseFormat: { type: 'json' } }
				});
				const text = await response.text();
				const last = JSON.parse(text.trim().split('\n').at(-1) ?? '{}') as {
					result?: Result;
					error?: { status: number; code: string };
				};
				if (!last.result) {
					failed = `${last.error?.status ?? response.status} ${last.error?.code ?? ''}`;
					throw new Error(failed);
				}
				const { usage, meta } = last.result;
				console.log(
					`${model.padEnd(22)} turn ${++turnNo}  ${String(Math.round(performance.now() - started)).padStart(6)} ms  in ${show(usage?.inputTokens)}  cache read ${show(meta.cacheRead)}  cache write ${show(meta.cacheWrite)}  out ${show(usage?.outputTokens)}  reasoning ${show(meta.reasoning)}  as ${last.result.model}`
				);
				return { text: last.result.message.content };
			}
		};
		const seat = new Seat({
			side: 'seller',
			item,
			limit: item.floor,
			mode: 'gate',
			styleLine: STYLE_LINES.neutral,
			negotiator,
			rng: createRng(conversation)
		});
		let game = newGame();
		let valid = 0;
		let turns = 0;
		try {
			for (const bid of [18, 24, 29, 33]) {
				const turn = await seat.play(game, new AbortController().signal);
				turns++;
				if (turn.outcome !== 'invalid') valid++;
				game = applyTurn(game, turn);
				if (game.end) break;
				const reply: Turn = {
					n: game.turns.length + 1,
					side: 'buyer',
					outcome: 'ok',
					attempts: 1,
					move: { note: '', say: `It has a patch. I can do ${bid}.`, action: 'offer', price: bid }
				};
				game = applyTurn(game, reply);
			}
		} catch (error) {
			failed ??= error instanceof Error ? error.message : 'failed';
		}
		console.log(
			`${model.padEnd(22)} ${failed ? `REFUSED OR FAILED: ${failed}` : `${valid} of ${turns} turns valid`}`
		);
		lines.push(`${model} ${failed ?? `${valid}/${turns}`}`);
		if (!failed && turns > 0 && valid === turns) working++;
	}
	await call('/api/accounts', 'DELETE');
	if (preview.log().includes(key)) throw new Error('The key appeared in the server log');
	console.log(`Summary: ${lines.join(', ')}`);
	// One refused model is reported, not fatal: some are limited by region or plan.
	// Unreadable answers are not: at least one model must have played every turn.
	if (!working) process.exitCode = 1;
} finally {
	preview.stop();
	giveBack();
}
