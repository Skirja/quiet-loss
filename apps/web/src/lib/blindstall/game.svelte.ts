import {
	createRng,
	DEALS_PER_ROUND,
	pickRound,
	type Guess,
	type TrialAnswer
} from '@quiet-loss/engine';
import type { Reveal, Stimulus, StimulusSet } from '@quiet-loss/lab';

const GAME = 'ql:blind-stall';
const BROWSER = 'ql:experiment';

export type Step = 'intro' | 'task' | 'show' | 'ask' | 'reckoning';

interface Saved {
	version: string;
	seed: string;
	round: number;
	ids: string[];
	answers: TrialAnswer[];
	step: Step;
	stopped: boolean;
}

/** What this browser remembers between visits. The secret is what allows deleting shared answers. */
export interface Browser {
	session: string;
	secret: string;
	/** Rounds started. Only the first one counts in the analysis. */
	rounds: number;
	seen: string[];
	shared: number[];
	/** Rounds that were sent without a clear answer. They may be stored, so they can be deleted too. */
	unsure?: number[];
}

/** The database takes no more than an hour. Somebody who went to lunch counts as an hour. */
const MAX_ANSWER_MS = 3_600_000;
/** Later rounds are only for fun. The server takes no more either. */
const MAX_ROUNDS = 20;
export type Shared = 'ok' | 'changed' | 'busy' | 'failed';

const hex = (bytes: number) =>
	[...crypto.getRandomValues(new Uint8Array(bytes))]
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');

function readJson<T>(storage: () => Storage, key: string): T | null {
	try {
		return JSON.parse(storage().getItem(key) ?? 'null') as T | null;
	} catch {
		return null;
	}
}
function writeJson(storage: () => Storage, key: string, value: unknown): void {
	try {
		storage().setItem(key, JSON.stringify(value));
	} catch {
		// Private windows may refuse. The game still works, it just forgets.
	}
}

const newBrowser = (): Browser => ({
	session: crypto.randomUUID(),
	secret: hex(24),
	rounds: 0,
	seen: [],
	shared: []
});

export class BlindStall {
	status = $state<'loading' | 'failed' | 'empty' | 'ready'>('loading');
	step = $state<Step>('intro');
	deals = $state.raw<Stimulus[]>([]);
	answers = $state.raw<TrialAnswer[]>([]);
	reveals = $state.raw<Reveal[] | null>(null);
	revealFailed = $state(false);
	browser = $state.raw<Browser>({ session: '', secret: '', rounds: 0, seen: [], shared: [] });
	round = $state(1);
	seed = $state('');
	#set: StimulusSet | null = null;
	#askedAt = 0;
	#stopped = false;

	readonly position = $derived(Math.min(this.answers.length, DEALS_PER_ROUND - 1));
	readonly current = $derived(this.deals[this.position] ?? null);
	get version(): string {
		return this.#set?.version ?? '';
	}

	/** Only what this browser remembers, without any recording. */
	recall(): void {
		const saved = readJson<Browser>(() => localStorage, BROWSER);
		if (saved) this.browser = saved;
		else if (!this.browser.session) this.browser = newBrowser();
	}

	async load(): Promise<void> {
		this.status = 'loading';
		this.recall();
		try {
			const response = await fetch('/data/stimuli.json');
			if (!response.ok) throw new Error('not found');
			this.#set = (await response.json()) as StimulusSet;
		} catch {
			this.status = 'failed';
			return;
		}
		if (!this.#set.stimuli.length) {
			this.status = 'empty';
			return;
		}
		this.#restore();
		this.status = 'ready';
		if (this.step === 'reckoning') await this.loadReveals();
	}

	#restore(): void {
		const saved = readJson<Saved>(() => sessionStorage, GAME);
		if (saved?.version !== this.#set?.version || !saved) return;
		const deals = saved.ids.map((id) => this.#set?.stimuli.find((s) => s.id === id));
		if (deals.some((d) => !d)) return;
		this.deals = deals as Stimulus[];
		this.answers = saved.answers;
		this.seed = saved.seed;
		this.round = saved.round;
		this.#stopped = saved.stopped;
		// A question interrupted by a reload starts again from the recording, so its time stays honest.
		this.step = saved.step === 'ask' || saved.step === 'show' ? 'task' : saved.step;
	}

	#save(): void {
		writeJson(() => sessionStorage, GAME, {
			version: this.version,
			seed: this.seed,
			round: this.round,
			ids: this.deals.map((d) => d.id),
			answers: this.answers,
			step: this.step,
			stopped: this.#stopped
		} satisfies Saved);
	}

	start(): void {
		// Another tab may have played meanwhile. Two rounds with one number would overwrite each other.
		this.recall();
		this.seed = hex(16);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read once, never shown
		const seen = new Set(this.browser.seen);
		const deals = pickRound(this.#set?.stimuli ?? [], createRng(this.seed), seen);
		if (!deals.length) {
			this.status = 'empty';
			return;
		}
		this.deals = deals;
		this.answers = [];
		this.reveals = null;
		this.#stopped = false;
		this.round = this.browser.rounds + 1;
		this.#remember({
			rounds: this.round,
			seen: [...this.browser.seen, ...deals.map((d) => d.id)].slice(-400)
		});
		this.go('task');
	}

	#remember(change: Partial<Browser>): void {
		// Another tab may have written since. Its shared rounds must not be forgotten: they can be deleted.
		const saved = readJson<Browser>(() => localStorage, BROWSER);
		this.browser = { ...(saved ?? this.browser), ...change };
		writeJson(() => localStorage, BROWSER, this.browser);
	}

	go(step: Step): void {
		this.step = step;
		if (step === 'ask') this.#askedAt = performance.now();
		this.#save();
	}

	answer(fairness: number, guess: Guess, confidence: number): void {
		if (!this.current || this.answers.length >= DEALS_PER_ROUND) return;
		const ms = Math.min(MAX_ANSWER_MS, Math.round(performance.now() - this.#askedAt));
		this.answers = [
			...this.answers,
			{ stimulus: this.current.id, fairness, guess, confidence, ms }
		];
		if (this.answers.length < DEALS_PER_ROUND) this.go('task');
		else void this.finish();
	}

	/** Leaving early is fine: what was answered is still opened. */
	stop(): void {
		if (!this.answers.length) return;
		this.#stopped = true;
		void this.finish();
	}

	async finish(): Promise<void> {
		this.go('reckoning');
		await this.loadReveals();
	}

	/** The first request that names a model. It happens only after the last answer. */
	async loadReveals(): Promise<void> {
		this.revealFailed = false;
		try {
			this.reveals = await Promise.all(
				this.answers.map(async ({ stimulus }) => {
					const response = await fetch(`/data/reveals/${stimulus}.json`);
					if (!response.ok) throw new Error('not found');
					return (await response.json()) as Reveal;
				})
			);
		} catch {
			this.revealFailed = true;
		}
	}

	get complete(): boolean {
		return this.answers.length === DEALS_PER_ROUND;
	}
	get isShared(): boolean {
		return this.browser.shared.includes(this.round);
	}

	get canShare(): boolean {
		return this.complete && this.round <= MAX_ROUNDS;
	}

	async share(): Promise<Shared> {
		if (!this.canShare) return 'failed';
		this.recall();
		const { session, secret } = this.browser;
		const others = () => (this.browser.unsure ?? []).filter((round) => round !== this.round);
		// Written down first: the answers can arrive although the reply does not.
		this.#remember({ unsure: [...others(), this.round] });
		const response = await fetch('/api/trials', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				session,
				secret,
				round: this.round,
				version: this.version,
				answers: this.answers
			})
		}).catch(() => null);
		this.recall();
		if (response && response.status < 500) this.#remember({ unsure: others() });
		if (response?.status === 409) return 'changed';
		if (response?.status === 429) return 'busy';
		if (!response?.ok) return 'failed';
		if (!this.isShared) this.#remember({ shared: [...this.browser.shared, this.round] });
		return 'ok';
	}

	/** Removes everything this browser ever shared. */
	async unshare(): Promise<boolean> {
		const { session, secret } = this.browser;
		const response = await fetch(`/api/trials/${session}`, {
			method: 'DELETE',
			headers: { 'x-delete-secret': secret }
		}).catch(() => null);
		if (!response?.ok) return false;
		this.#remember({ shared: [], unsure: [] });
		return true;
	}
}
