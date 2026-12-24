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
import { SessionNegotiator } from '#lib/ai/session-negotiator.js';
import { listenToRoom } from './bell.js';
import { joinHashOf, randomHex, roomIdOf, sealLimit } from './seal.js';

interface Mine {
	id: string;
	/** The invite code. Only the host keeps it, to show the link again. */
	code: string | null;
	token: string;
	topic: string;
	limit: number | null;
	nonce: string | null;
	styleLine: string;
}
interface Reply {
	version: number;
	topic: string;
	token?: string;
	view: RoomView;
}
export type RoomProblem = 'closed' | 'full' | 'wrong_code' | 'missing' | 'off' | 'busy' | 'lost';

const keyOf = (id: string) => `ql:room:${id}`;

/** One person's end of a two-player room. The limit and its nonce never leave this browser. */
export class Room {
	view = $state.raw<RoomView | null>(null);
	problem = $state<RoomProblem | null>(null);
	/** What went wrong with this person's own AI, as an AI Connect code. */
	aiProblem = $state<string | null>(null);
	thinking = $state(false);
	sending = $state(false);
	mine = $state.raw<Mine | null>(null);
	/** Epoch ms on this browser's clock, worked out from the server's "time left". */
	deadline = $state<number | null>(null);
	#version = -1;
	#stop: (() => void) | null = null;
	#seat: Seat | null = null;
	#control: AbortController | null = null;
	#playing = 0;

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

	/** Comes back to a room this tab already belongs to. */
	async resume(code: string): Promise<boolean> {
		const id = await roomIdOf(code);
		try {
			this.mine = JSON.parse(sessionStorage.getItem(keyOf(id)) ?? 'null') as Mine | null;
		} catch {
			this.mine = null;
		}
		if (!this.mine) return false;
		await this.refresh();
		this.#listen();
		return this.view !== null;
	}

	async join(code: string): Promise<boolean> {
		const id = await roomIdOf(code);
		const reply = await this.#send(`/api/rooms/${id}/act`, {
			version: 0,
			message: { type: 'join', codeHash: await joinHashOf(code) }
		});
		if (!reply?.token) return false;
		this.#keep({
			id,
			code: null,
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

	async seal(limit: number, styleLine: string): Promise<void> {
		if (!this.mine || !this.side) return;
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
		await this.act({ type: 'reveal', limit: mine.limit, nonce: mine.nonce });
		this.#revealing = false;
	}

	async stop(): Promise<void> {
		this.#control?.abort();
		await this.act({ type: 'stop' });
	}

	async act(message: object): Promise<boolean> {
		if (!this.mine) return false;
		this.sending = true;
		const reply = await this.#send(`/api/rooms/${this.mine.id}/act`, {
			version: Math.max(0, this.#version),
			message
		});
		this.sending = false;
		if (reply) this.#accept(reply);
		else await this.refresh();
		return reply !== null;
	}

	#refreshing: Promise<void> | null = null;
	#again = false;
	/** One question at a time, however often the bell rings: the other side can ring it too. */
	refresh(): Promise<void> {
		if (this.#refreshing) {
			this.#again = true;
			return this.#refreshing;
		}
		this.#refreshing = this.#ask().finally(() => {
			this.#refreshing = null;
			if (!this.#again) return;
			this.#again = false;
			setTimeout(() => void this.refresh(), 300);
		});
		return this.#refreshing;
	}
	async #ask(): Promise<void> {
		if (!this.mine) return;
		const reply = await this.#send(`/api/rooms/${this.mine.id}`, null);
		if (reply) this.#accept(reply);
	}

	leave(): void {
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
		if (!this.mine || this.#stop) return;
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
				...(body ? { body: JSON.stringify(body) } : {})
			});
			const json = (await response.json().catch(() => null)) as (Reply & { error?: string }) | null;
			if (response.ok && json) {
				if (this.problem === 'lost') this.problem = null;
				return json;
			}
			const error = json?.error;
			if (
				error === 'closed' ||
				error === 'full' ||
				error === 'wrong_code' ||
				error === 'missing' ||
				error === 'off'
			) {
				this.problem = error;
				if (error !== 'off') this.leave();
			}
			return null;
		} catch {
			// The connection dropped. The bell or the next question to the server brings it back.
			this.problem = 'lost';
			return null;
		}
	}

	#accept(reply: Reply): void {
		// Two answers can arrive in the wrong order. Equal versions still count: time may have run out.
		if (reply.version < this.#version) return;
		this.#version = reply.version;
		// Cleaned by the server, and cleaned again here: these are a stranger's words.
		const turns = reply.view.turns.map((t) => ({
			...t,
			move: t.move && { ...t.move, say: cleanText(t.move.say, MAX_SAY) }
		}));
		this.view = { ...reply.view, turns };
		this.deadline = reply.view.msLeft === null ? null : Date.now() + reply.view.msLeft;
		if (this.view.phase !== 'haggling') this.#control?.abort();
		void this.#play();
		void this.#reveal();
	}

	/** Lets this person's AI take its turn, once, inside this browser's own gate. */
	async #play(): Promise<void> {
		const { view, mine } = this;
		if (view?.phase !== 'haggling' || view.toMove !== view.you || !mine?.limit || this.aiProblem)
			return;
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
