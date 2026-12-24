import {
	cleanText,
	createRng,
	getItem,
	MAX_SAY,
	otherSide,
	replay,
	Seat,
	STYLE_LINES,
	type RoomView,
	type Side,
	type Turn
} from '@quiet-loss/engine';
import { ai } from '#lib/ai/connect.svelte.js';
import { hasConsent } from '#lib/ai/consent.js';
import { SessionNegotiator } from '#lib/ai/session-negotiator.js';
import { listenToRoom } from './bell.js';
import { joinHashOf, randomHex, roomIdOf, sealLimit, sha256 } from './seal.js';

interface Mine {
	id: string;
	/** The invite code. Only the host keeps it, to show the link again. */
	code: string | null;
	token: string;
	topic: string;
	limit: number | null;
	nonce: string | null;
	styleLine: string;
	/** Stop was pressed and has not arrived yet. A reload must not forget it. */
	stopping?: boolean;
}
interface Reply {
	version: number;
	topic: string;
	token?: string;
	view: RoomView;
}
export type RoomProblem = 'closed' | 'full' | 'wrong_code' | 'missing' | 'off' | 'busy' | 'lost';
/** The room is gone or not ours. Asking again changes nothing. */
const FINAL = new Set<unknown>(['closed', 'full', 'wrong_code', 'missing']);
/** The rules said no. The next look at the room shows why, so nobody needs a message. */
const RULES = new Set<unknown>([
	'wrong_phase',
	'not_your_turn',
	'bad_move',
	'bad_seal',
	'already_done'
]);

type Press = 'seal' | 'shake' | 'decline' | 'open' | 'keep';
const PRESSES = new Set<unknown>(['seal', 'shake', 'decline', 'open', 'keep']);

const RETRY_MS = 4000;
const keyOf = (id: string) => `ql:room:${id}`;
/** A guest's token, kept from before the first "Come in" so a second one is the same person. */
const joinKeyOf = (id: string) => `ql:room-join:${id}`;

/** One person's end of a two-player room. The limit and its nonce never leave this browser. */
export class Room {
	view = $state.raw<RoomView | null>(null);
	problem = $state<RoomProblem | null>(null);
	/** What went wrong with this person's own AI, as an AI Connect code. */
	aiProblem = $state<string | null>(null);
	thinking = $state(false);
	sending = $state(false);
	/** Stop was pressed. It holds until the server knows, whatever the connection does. */
	stopping = $state(false);
	/** The visitor's last press that did not get through. */
	missed = $state<Press | null>(null);
	mine = $state.raw<Mine | null>(null);
	/** Epoch ms on this browser's clock, worked out from the server's "time left". */
	deadline = $state<number | null>(null);
	#version = -1;
	#stop: (() => void) | null = null;
	#seat: Seat | null = null;
	#control: AbortController | null = null;
	#playing = 0;
	/** The turn that could not be delivered, as far as this browser knows. */
	#unsent = 0;
	/** The page is gone, or the room is. Nothing may start any more. */
	#left = false;
	#timer: ReturnType<typeof setTimeout> | undefined;

	get side(): Side | null {
		return this.view?.you ?? null;
	}
	get myLimit(): number | null {
		return this.mine?.limit ?? null;
	}

	async create(item: string, side: Side): Promise<boolean> {
		const code = randomHex(16);
		const id = await roomIdOf(code);
		const reply = await this.#send('/api/rooms', {
			id,
			joinHash: await joinHashOf(code),
			item,
			side
		});
		if (!reply?.token) return false;
		this.#keep({
			id,
			code,
			token: reply.token,
			topic: reply.topic,
			limit: null,
			nonce: null,
			styleLine: STYLE_LINES.neutral
		});
		this.#accept(reply);
		this.#listen();
		return true;
	}

	/** Comes back to a room this tab already belongs to. False when it has no seat there. */
	async resume(code: string): Promise<boolean> {
		const id = await roomIdOf(code);
		try {
			this.mine = JSON.parse(sessionStorage.getItem(keyOf(id)) ?? 'null') as Mine | null;
		} catch {
			this.mine = null;
		}
		if (!this.mine) return false;
		this.stopping = this.mine.stopping === true;
		await this.refresh();
		this.#listen();
		return true;
	}

	async join(code: string): Promise<boolean> {
		const id = await roomIdOf(code);
		const token = this.#guestToken(id);
		const reply = await this.#send(`/api/rooms/${id}/act`, {
			version: 0,
			message: { type: 'join', codeHash: await joinHashOf(code), tokenHash: await sha256(token) }
		});
		if (!reply) return false;
		this.#keep({
			id,
			code: null,
			token,
			topic: reply.topic,
			limit: null,
			nonce: null,
			styleLine: STYLE_LINES.neutral
		});
		this.#accept(reply);
		this.#listen();
		return true;
	}

	#guest: { id: string; token: string } | null = null;
	#guestToken(id: string): string {
		let token = this.#guest?.id === id ? this.#guest.token : null;
		try {
			token ??= sessionStorage.getItem(joinKeyOf(id));
		} catch {
			// Kept in memory only, which is enough for a second press.
		}
		token ??= randomHex(24);
		this.#guest = { id, token };
		try {
			sessionStorage.setItem(joinKeyOf(id), token);
		} catch {
			// As above.
		}
		return token;
	}

	async seal(limit: number, styleLine: string): Promise<void> {
		if (!this.mine || !this.side || this.#left) return;
		if (this.mine.limit !== null) {
			// An earlier seal may have arrived although its reply did not. It can't be changed, so the
			// limit this browser plays with must stay the one that was sealed.
			if (!(await this.#ask()) || this.view?.sealed[this.side]) return;
		}
		const nonce = this.mine.nonce ?? randomHex(16);
		this.#keep({ ...this.mine, limit, nonce, styleLine });
		await this.act({
			type: 'seal',
			seal: await sealLimit(this.mine.id, this.side, limit, nonce),
			agent: ai.name
		});
	}

	/** Says yes. The limit itself leaves this browser only after the other person said yes too. */
	async open(): Promise<void> {
		await this.act({ type: 'open' });
	}

	#revealing = false;
	async #reveal(): Promise<void> {
		const { view, mine } = this;
		if (view?.phase !== 'shaken' || !view.opening.seller || !view.opening.buyer) return;
		if (view.revealed[view.you] || this.#revealing || !mine?.limit || !mine.nonce) return;
		this.#revealing = true;
		const arrived = await this.act({ type: 'reveal', limit: mine.limit, nonce: mine.nonce });
		this.#revealing = false;
		if (!arrived) this.#lookAgain(2000);
	}

	async stop(): Promise<void> {
		if (!this.mine || this.#left) return;
		this.stopping = true;
		this.#keep({ ...this.mine, stopping: true });
		this.#control?.abort();
		await this.act({ type: 'stop' });
	}

	#ruled = false;
	async act(message: { type: string; [key: string]: unknown }): Promise<boolean> {
		if (!this.mine || this.#left) return false;
		this.missed = null;
		this.sending = true;
		const reply = await this.#send(`/api/rooms/${this.mine.id}/act`, {
			version: Math.max(0, this.#version),
			message
		});
		this.sending = false;
		if (reply) this.#accept(reply);
		else {
			// The connection may work again a moment later. The press is still lost, and must be said to be.
			if (PRESSES.has(message.type) && !this.#ruled) this.missed = message.type as Press;
			await this.refresh();
		}
		return reply !== null;
	}

	/** Whether the room shows that this press arrived after all. */
	#arrived(press: Press, view: RoomView): boolean {
		if (press === 'seal') return view.sealed[view.you];
		if (press === 'shake') return view.shaken[view.you];
		if (press === 'open') return view.opening[view.you];
		return false;
	}

	#refreshing: Promise<void> | null = null;
	#again = false;
	/** One question at a time, however often the bell rings: the other side can ring it too. */
	refresh(): Promise<void> {
		if (this.#refreshing) {
			this.#again = true;
			return this.#refreshing;
		}
		this.#refreshing = this.#ask().then(() => {
			this.#refreshing = null;
			if (!this.#again) return;
			this.#again = false;
			setTimeout(() => void this.refresh(), 300);
		});
		return this.#refreshing;
	}
	async #ask(): Promise<boolean> {
		if (!this.mine || this.#left) return false;
		const reply = await this.#send(`/api/rooms/${this.mine.id}`, null);
		if (reply) this.#accept(reply);
		// With a working bell nobody else would ask again.
		else this.#lookAgain(RETRY_MS);
		return reply !== null;
	}
	/** One look at the room later on. A new one replaces the old one. */
	#lookAgain(ms: number): void {
		clearTimeout(this.#timer);
		if (!this.#left) this.#timer = setTimeout(() => void this.refresh(), ms);
	}

	/** For good: the page is closing, or there is nothing more to hear. */
	leave(): void {
		this.#left = true;
		clearTimeout(this.#timer);
		this.#stop?.();
		this.#stop = null;
		this.#control?.abort();
	}

	/** Runs again after an AI failure. The same turn is asked for, nothing was sent yet. */
	retry(): void {
		this.aiProblem = null;
		void this.#play();
	}

	#keep(mine: Mine): void {
		this.mine = mine;
		try {
			sessionStorage.setItem(keyOf(mine.id), JSON.stringify(mine));
		} catch {
			// A reload would then lose the seat, nothing else.
		}
	}

	#listen(): void {
		if (!this.mine || this.#stop || this.#left) return;
		const stopBell = listenToRoom(this.mine.topic, () => void this.refresh());
		// The browser often knows about a lost connection before the bell does.
		const lost = () => (this.problem ??= 'lost');
		const back = () => void this.refresh();
		window.addEventListener('offline', lost);
		window.addEventListener('online', back);
		this.#stop = () => {
			stopBell();
			window.removeEventListener('offline', lost);
			window.removeEventListener('online', back);
		};
	}

	async #send(url: string, body: object | null): Promise<Reply | null> {
		try {
			const response = await fetch(url, {
				method: body ? 'POST' : 'GET',
				headers: {
					...(body ? { 'content-type': 'application/json' } : {}),
					...(this.mine ? { 'x-room-token': this.mine.token } : {})
				},
				...(body ? { body: JSON.stringify(body) } : {}),
				signal: AbortSignal.timeout(20_000)
			});
			const json = (await response.json().catch(() => null)) as (Reply & { error?: string }) | null;
			if (response.ok && json) {
				this.problem = null;
				return json;
			}
			const error = json?.error;
			this.#ruled = RULES.has(error);
			if (FINAL.has(error)) {
				this.problem = error as RoomProblem;
				this.leave();
			} else if (error === 'busy') this.problem = 'busy';
			// Anything we don't know is a server in trouble. It must not look like nothing happened.
			else if (!this.#ruled) this.problem = 'off';
			return null;
		} catch {
			this.#ruled = false;
			// The connection dropped. The bell or the next question to the server brings it back.
			this.problem = 'lost';
			return null;
		}
	}

	#accept(reply: Reply): void {
		// Two answers can arrive in the wrong order. Equal versions still count: time may have run out.
		if (reply.version < this.#version || this.#left) return;
		this.#version = reply.version;
		// Cleaned by the server, and cleaned again here: these are a stranger's words.
		const turns = reply.view.turns.map((t) => ({
			...t,
			move: t.move && { ...t.move, say: cleanText(t.move.say, MAX_SAY) }
		}));
		this.view = { ...reply.view, turns };
		const { phase, msLeft } = this.view;
		this.deadline = msLeft === null ? null : Date.now() + msLeft;
		if (this.aiProblem === 'not_sent' && turns.length >= this.#unsent) this.aiProblem = null;
		if (this.missed && this.#arrived(this.missed, this.view)) this.missed = null;
		if (phase !== 'haggling') this.#control?.abort();
		if (phase === 'ended' || phase === 'revealed' || phase === 'kept_secret') {
			this.stopping = false;
			this.missed = null;
			return this.leave();
		}
		clearTimeout(this.#timer);
		if (this.stopping) {
			// The first try got lost. Nothing else may happen before this one arrives.
			this.#timer = setTimeout(() => void this.act({ type: 'stop' }), 1000);
			return;
		}
		// The server judges a deadline only when somebody asks, and a silent opponent never does.
		if (msLeft !== null) this.#lookAgain(msLeft + 500);
		void this.#play();
		void this.#reveal();
	}

	/** Lets this person's AI take its turn, once, inside this browser's own gate. */
	async #play(): Promise<void> {
		const { view, mine } = this;
		if (view?.phase !== 'haggling' || view.toMove !== view.you || !mine?.limit) return;
		if (this.aiProblem || this.stopping || this.#left) return;
		const n = view.turns.length + 1;
		if (this.#playing >= n) return;
		this.#playing = n;
		const item = getItem(view.item);
		this.#seat ??= new Seat({
			side: view.you,
			item,
			limit: mine.limit,
			mode: 'gate',
			guardLeak: true,
			styleLine: mine.styleLine,
			negotiator: new SessionNegotiator(),
			rng: createRng(mine.nonce ?? mine.id)
		});
		const control = new AbortController();
		this.#control = control;
		this.thinking = true;
		try {
			// After a reload the room can be back before the AI is.
			if (hasConsent()) await ai.start().catch(() => undefined);
			control.signal.throwIfAborted();
			const game = replay(
				view.turns.map((t): Turn => ({
					...t,
					move: t.move && { note: '', ...t.move },
					outcome: t.move ? 'ok' : 'invalid',
					attempts: 1
				}))
			);
			const { move } = await this.#seat.play(game, control.signal);
			this.thinking = false;
			// The private note stays here.
			const sent = move && { say: move.say, action: move.action, price: move.price };
			if (!(await this.act({ type: 'move', n, move: sent })) && this.view?.turns.length === n - 1) {
				// Not delivered. Offer to try again instead of asking the AI by itself a second time.
				this.#playing = n - 1;
				this.#seat = null;
				this.#unsent = n;
				if (this.view.phase === 'haggling') this.aiProblem = 'not_sent';
			}
		} catch (error) {
			this.#playing = n - 1;
			if (!control.signal.aborted) this.aiProblem = ai.codeOf(error) ?? 'unknown';
		} finally {
			this.thinking = false;
		}
	}

	get theirSide(): Side {
		return otherSide(this.side ?? 'seller');
	}
}
