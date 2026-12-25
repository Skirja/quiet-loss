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
	ids: string[];
	answers: TrialAnswer[];
	step: Step;
}

/** What this browser remembers between visits, so that another round brings other recordings. */
interface Browser {
	seen: string[];
}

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

export class BlindStall {
	status = $state<'loading' | 'failed' | 'empty' | 'ready'>('loading');
	step = $state<Step>('intro');
	deals = $state.raw<Stimulus[]>([]);
	answers = $state.raw<TrialAnswer[]>([]);
	reveals = $state.raw<Reveal[] | null>(null);
	revealFailed = $state(false);
	seed = $state('');
	#set: StimulusSet | null = null;
	/** For a browser that refuses to remember. */
	#seen: string[] = [];

	readonly position = $derived(Math.min(this.answers.length, DEALS_PER_ROUND - 1));
	readonly current = $derived(this.deals[this.position] ?? null);
	get version(): string {
		return this.#set?.version ?? '';
	}

	async load(): Promise<void> {
		this.status = 'loading';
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
		// A question interrupted by a reload starts again from the recording.
		this.step = saved.step === 'ask' || saved.step === 'show' ? 'task' : saved.step;
	}

	#save(): void {
		writeJson(() => sessionStorage, GAME, {
			version: this.version,
			seed: this.seed,
			ids: this.deals.map((d) => d.id),
			answers: this.answers,
			step: this.step
		} satisfies Saved);
	}

	start(): void {
		this.seed = hex(16);
		// Read again for every round: another tab may have played meanwhile.
		const seen = readJson<Browser>(() => localStorage, BROWSER)?.seen ?? this.#seen;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read once, never shown
		const deals = pickRound(this.#set?.stimuli ?? [], createRng(this.seed), new Set(seen));
		if (!deals.length) {
			this.status = 'empty';
			return;
		}
		this.deals = deals;
		this.answers = [];
		this.reveals = null;
		this.#seen = [...seen, ...deals.map((d) => d.id)].slice(-400);
		writeJson(() => localStorage, BROWSER, { seen: this.#seen } satisfies Browser);
		this.go('task');
	}

	go(step: Step): void {
		this.step = step;
		this.#save();
	}

	answer(fairness: number, guess: Guess, confidence: number): void {
		if (!this.current || this.answers.length >= DEALS_PER_ROUND) return;
		this.answers = [...this.answers, { stimulus: this.current.id, fairness, guess, confidence }];
		if (this.answers.length < DEALS_PER_ROUND) this.go('task');
		else void this.finish();
	}

	/** Leaving early is fine: what was answered is still opened. */
	stop(): void {
		if (this.answers.length) void this.finish();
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
}
