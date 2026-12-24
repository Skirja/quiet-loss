// One browser's end of a two-player room, against the real rules with a server made of a variable.
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import {
	act,
	newRoom,
	otherSide,
	settle,
	TURN_MS,
	viewFor,
	type RoomMessage,
	type RoomState,
	type Side
} from '@quiet-loss/engine';
import { joinHashOf, roomIdOf, sealLimit } from '../src/lib/room/seal.js';

const CODE = 'a'.repeat(32);
let answers: (() => Promise<string>)[] = [];
let asked = 0;
let bell: () => void = () => undefined;
vi.mock('#lib/ai/consent.js', () => ({ hasConsent: () => true }));
vi.mock('#lib/ai/connect.svelte.js', () => ({
	ai: { name: 'FIXTURE AI', start: () => Promise.resolve(true), codeOf: () => null }
}));
vi.mock('#lib/ai/session-negotiator.js', () => ({
	SessionNegotiator: class {
		async next(_: unknown, signal: AbortSignal) {
			asked++;
			const next = answers.shift();
			if (!next)
				return new Promise((_, no) =>
					signal.addEventListener('abort', () => no(signal.reason as Error))
				);
			return { text: await next() };
		}
	}
}));
vi.mock('../src/lib/room/bell.js', () => ({
	listenToRoom: (_: string, refresh: () => void) => {
		bell = refresh;
		return () => (bell = () => undefined);
	}
}));

/** What happens to the next requests: they arrive or not, and the reply comes back or not. */
type Fate = 'ok' | 'no request' | 'no reply' | '503' | '500';
let fates: { get: Fate[]; post: Fate[] };
let state: RoomState;
let version: number;
let posted: RoomMessage['type'][];
const tokens = new Map<string, Side>();
const store = new Map<string, string>();

const sha = async (text: string) =>
	Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toString(
		'hex'
	);

async function server(url: string, init: RequestInit): Promise<Response> {
	const fate = fates[init.method === 'POST' ? 'post' : 'get'].shift() ?? 'ok';
	if (fate === 'no request') throw new TypeError('fetch failed');
	if (fate === '503') return Response.json({ error: 'off' }, { status: 503 });
	if (fate === '500') return Response.json({ message: 'Something went wrong' }, { status: 500 });
	const token = new Headers(init.headers).get('x-room-token') ?? '';
	const id = await roomIdOf(CODE);
	if (init.method === 'POST') {
		const { message } = JSON.parse(init.body as string) as { message: RoomMessage };
		posted.push(message.type);
		const joining = message.type === 'join';
		const side = joining ? otherSide(state.host) : tokens.get(await sha(token));
		if (!side) return Response.json({ error: 'wrong_code' }, { status: 403 });
		const full =
			message.type === 'reveal'
				? {
						...message,
						matches: (await sealLimit(id, side, message.limit, message.nonce)) === state.seals[side]
					}
				: message;
		const result = act(state, joining ? null : side, full, Date.now());
		if (!result.ok) return Response.json({ error: result.error }, { status: 409 });
		if (result.state !== state) version++;
		state = result.state;
		if (joining) tokens.set(message.tokenHash, side);
		if (fate === 'no reply') throw new TypeError('network error');
		return Response.json({ version, topic: 't', view: viewFor(state, side, Date.now()) });
	}
	const side = tokens.get(await sha(token)) as Side;
	const view = viewFor(settle(state, Date.now()), side, Date.now());
	return Response.json({ version, topic: 't', view });
}

const say = (action: string, price: number | null) => () =>
	Promise.resolve(JSON.stringify({ note: '', say: 'Hello.', action, price }));
const other = (message: RoomMessage) => {
	const result = act(state, 'buyer', message, Date.now());
	if (!result.ok) throw new Error(result.error);
	state = result.state;
	version++;
};
/** Lets everything that is only waiting for promises finish. SHA-256 needs real turns of the loop. */
const settleDown = async () => {
	for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r));
};
const pass = async (ms: number) => {
	await vi.advanceTimersByTimeAsync(ms);
	await settleDown();
};

/** A room in which this browser sells, both have joined and the other side has sealed. */
async function seated() {
	const id = await roomIdOf(CODE);
	state = newRoom({
		item: 'shy-lamp',
		host: 'seller',
		joinHash: await joinHashOf(CODE),
		tokenHash: await sha('S'),
		now: Date.now()
	});
	tokens.set(await sha('S'), 'seller');
	const joined = act(
		state,
		null,
		{ type: 'join', codeHash: state.joinHash, tokenHash: 'B' },
		Date.now()
	);
	if (!joined.ok) throw new Error(joined.error);
	state = joined.state;
	other({ type: 'seal', seal: 'b'.repeat(64), agent: 'x' });
	store.set(
		`ql:room:${id}`,
		JSON.stringify({
			id,
			code: CODE,
			token: 'S',
			topic: 't',
			limit: null,
			nonce: null,
			styleLine: ''
		})
	);
	const room = new Room();
	expect(await room.resume(CODE)).toBe(true);
	return room;
}

// Compiling the page's code takes a while on a busy machine. It must not count against a test.
let Room: typeof import('../src/lib/room/client.svelte.js').Room;
beforeAll(async () => {
	({ Room } = await import('../src/lib/room/client.svelte.js'));
}, 60_000);

beforeEach(() => {
	vi.useFakeTimers({
		toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date']
	});
	fates = { get: [], post: [] };
	answers = [];
	asked = 0;
	version = 0;
	posted = [];
	tokens.clear();
	store.clear();
	vi.stubGlobal('fetch', server);
	vi.stubGlobal('window', new EventTarget());
	vi.stubGlobal('sessionStorage', {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, value: string) => void store.set(k, value)
	});
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('a two-player room in the browser', () => {
	test('Stop holds when its message gets lost, and no AI is asked again', async () => {
		const room = await seated();
		await room.seal(40, '');
		await settleDown();
		expect(asked).toBe(1);
		fates.post = ['no request', '503'];
		await room.stop();
		expect(room.stopping).toBe(true);
		bell();
		await settleDown();
		expect(asked).toBe(1);
		await pass(1000);
		await pass(1000);
		expect(room.view).toMatchObject({ phase: 'ended', reason: 'stop', endedBy: 'seller' });
		expect(room.stopping).toBe(false);
		expect(asked).toBe(1);
	});

	test('Stop also holds after a reload', async () => {
		const room = await seated();
		await room.seal(40, '');
		await settleDown();
		fates = { get: ['no request'], post: ['no request'] };
		await room.stop();
		room.leave();
		asked = 0;
		const again = new Room();
		await again.resume(CODE);
		expect(again.stopping).toBe(true);
		await pass(1000);
		expect(again.view).toMatchObject({ phase: 'ended', reason: 'stop' });
		expect(asked).toBe(0);
	});

	test('a press that did not get through is said, until it does', async () => {
		const room = await seated();
		fates.post = ['503'];
		await room.seal(40, '');
		expect(room.problem).toBeNull();
		expect(room.missed).toBe('seal');
		await room.seal(40, '');
		expect(room.missed).toBeNull();
		expect(room.view?.sealed.seller).toBe(true);
	});

	test('a silent opponent: the room is asked again once the time is up', async () => {
		const room = await seated();
		answers = [say('offer', 60)];
		await room.seal(40, '');
		await settleDown();
		expect(room.view?.toMove).toBe('buyer');
		await pass(TURN_MS - 1000);
		expect(room.view?.phase).toBe('haggling');
		await pass(2000);
		expect(room.view).toMatchObject({ phase: 'ended', reason: 'left', endedBy: 'buyer' });
	});

	test('a move that comes too late shows how it ended', async () => {
		const room = await seated();
		let answer: (text: string) => void = () => undefined;
		answers = [() => new Promise<string>((yes) => (answer = yes))];
		await room.seal(40, '');
		await settleDown();
		vi.setSystemTime(Date.now() + TURN_MS + 1);
		answer(await say('offer', 60)());
		await settleDown();
		expect(room.problem).toBeNull();
		expect(room.view).toMatchObject({ phase: 'ended', reason: 'left', endedBy: 'seller' });
	});

	test.each(['503', '500'] as const)('one %s is said and then forgotten', async (fate) => {
		const room = await seated();
		fates = { get: [fate], post: [] };
		await room.refresh();
		expect(room.problem).toBe('off');
		expect(room.view?.phase).toBe('sealing');
		await pass(4000);
		expect(room.problem).toBeNull();
	});

	test('a move that arrived without a reply does not block the next turn', async () => {
		const room = await seated();
		answers = [say('offer', 60), say('accept', null)];
		fates = { get: ['no request'], post: ['ok', 'no reply'] };
		await room.seal(40, '');
		await settleDown();
		expect(room.aiProblem).toBe('not_sent');
		other({ type: 'move', n: 2, move: { say: 'Fifty.', action: 'offer', price: 50 } });
		await pass(4000);
		expect(room.aiProblem).toBeNull();
		expect(room.view).toMatchObject({ phase: 'tentative', price: 50 });
	});

	test('the limit that was sealed stays, when only the reply got lost', async () => {
		const room = await seated();
		fates = { get: ['no request'], post: ['no reply'] };
		await room.seal(50, '');
		expect(room.view?.sealed.seller).toBe(false);
		await room.seal(35, '');
		expect(room.myLimit).toBe(50);
		expect(posted.filter((type) => type === 'seal')).toHaveLength(1);
	});

	test('a page that is gone starts nothing', async () => {
		const first = await seated();
		await first.seal(40, '');
		first.leave();
		asked = 0;
		const room = new Room();
		const back = room.resume(CODE);
		room.leave();
		await back;
		posted = [];
		await room.seal(40, '');
		expect(posted).toEqual([]);
		await pass(TURN_MS);
		expect(asked).toBe(0);
	});

	test('a guest whose reply got lost comes in on the second try', async () => {
		state = newRoom({
			item: 'shy-lamp',
			host: 'seller',
			joinHash: await joinHashOf(CODE),
			tokenHash: 'S',
			now: Date.now()
		});
		const room = new Room();
		fates.post = ['no reply'];
		expect(await room.join(CODE)).toBe(false);
		expect(room.problem).toBe('lost');
		expect(await room.join(CODE)).toBe(true);
		expect(room.side).toBe('buyer');
		// Somebody else is still a third person.
		store.clear();
		expect(await new Room().join(CODE)).toBe(false);
	});
});
