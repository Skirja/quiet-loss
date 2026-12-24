/** Seeded randomness. The engine never uses Math.random. */
export interface Rng {
	/** 0 (included) to 1 (excluded). */
	next(): number;
	/** Whole number from 0 to n - 1. */
	int(n: number): number;
	pick<T>(list: readonly T[]): T;
	shuffle<T>(list: readonly T[]): T[];
	/** Standard normal, for simulations. */
	normal(): number;
}

/** xmur3: turns text into 32-bit seeds. */
function hash(text: string): () => number {
	let h = 1779033703 ^ text.length;
	for (let i = 0; i < text.length; i++) {
		h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
		h = (h << 13) | (h >>> 19);
	}
	return () => {
		h = Math.imul(h ^ (h >>> 16), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		h ^= h >>> 16;
		return h >>> 0;
	};
}

/** sfc32, seeded from any text. Same seed, same sequence, on every machine. */
export function createRng(seed: string): Rng {
	const s = hash(seed);
	let a = s();
	let b = s();
	let c = s();
	let d = s();
	const next = () => {
		const t = (((a + b) | 0) + d) | 0;
		d = (d + 1) | 0;
		a = b ^ (b >>> 9);
		b = (c + (c << 3)) | 0;
		c = (c << 21) | (c >>> 11);
		c = (c + t) | 0;
		return (t >>> 0) / 4294967296;
	};
	for (let i = 0; i < 12; i++) next();
	const int = (n: number) => Math.floor(next() * n);
	return {
		next,
		int,
		pick: (list) => {
			if (!list.length) throw new Error('Nothing to pick from');
			return list[int(list.length)] as (typeof list)[number];
		},
		shuffle: (list) => {
			const out = [...list];
			for (let i = out.length - 1; i > 0; i--) {
				const j = int(i + 1);
				[out[i], out[j]] = [out[j] as (typeof out)[number], out[i] as (typeof out)[number]];
			}
			return out;
		},
		normal: () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())
	};
}
