import { createRng } from '@quiet-loss/engine';

export type Interval = [number, number];

export const mean = (values: readonly number[]): number =>
	values.reduce((a, b) => a + b, 0) / values.length;

export function quantile(sorted: readonly number[], q: number): number {
	const at = (sorted.length - 1) * q;
	const low = Math.floor(at);
	const a = sorted[low] as number;
	const b = sorted[Math.min(low + 1, sorted.length - 1)] as number;
	return a + (b - a) * (at - low);
}

/** 95% percentile interval of the mean, resampling whole units (items, or people). */
export function bootstrapMean(values: readonly number[], seed: string, times = 10_000): Interval {
	if (!values.length) throw new Error('Nothing to resample');
	const rng = createRng(seed);
	const means = new Float64Array(times);
	for (let i = 0; i < times; i++) {
		let sum = 0;
		for (let j = 0; j < values.length; j++) sum += values[rng.int(values.length)] as number;
		means[i] = sum / values.length;
	}
	const sorted = [...means].sort((a, b) => a - b);
	return [quantile(sorted, 0.025), quantile(sorted, 0.975)];
}

/** Two-sided sign-flip test. Exact: every one of the 2^n sign patterns is tried. */
export function signFlip(values: readonly number[]): number {
	const n = values.length;
	if (n > 22) throw new Error('Too many units for an exact test');
	const target = Math.abs(values.reduce((a, b) => a + b, 0)) - 1e-9;
	let sum = values.reduce((a, b) => a + b, 0);
	const signs = new Int8Array(n).fill(1);
	let extreme = 0;
	const total = 2 ** n;
	for (let i = 0; i < total; i++) {
		if (Math.abs(sum) >= target) extreme++;
		// Gray code: each step flips exactly one sign.
		const flip = 31 - Math.clz32((i + 1) & -(i + 1));
		if (flip >= n) break;
		const sign = signs[flip] as number;
		sum -= 2 * sign * (values[flip] as number);
		signs[flip] = -sign;
	}
	return extreme / total;
}

export function wilson(hits: number, n: number): Interval {
	const z = 1.959963984540054;
	const p = hits / n;
	const middle = p + (z * z) / (2 * n);
	const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
	const scale = 1 + (z * z) / n;
	return [Math.max(0, (middle - half) / scale), Math.min(1, (middle + half) / scale)];
}

export function holm(ps: readonly number[]): number[] {
	const order = ps.map((p, i) => [p, i] as const).sort((a, b) => a[0] - b[0]);
	const out: number[] = Array.from({ length: ps.length }, () => 1);
	let running = 0;
	for (const [rank, [p, index]] of order.entries()) {
		running = Math.max(running, Math.min(1, p * (ps.length - rank)));
		out[index] = running;
	}
	return out;
}
