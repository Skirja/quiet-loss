import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Allowance } from '@quiet-loss/ai';

export interface Ledger {
	/** Percent of the month already used when the lab first ran. */
	first: number;
	last: number;
	/** Percent points that passed while the lab existed. Includes the owner's own use. */
	spent: number;
	checkedAt: string;
}

export type Verdict =
	| { kind: 'go' }
	| { kind: 'wait'; until: string | null; why: string }
	| { kind: 'stop'; why: string };

export const MAX_MONTHLY_DEFAULT = 25;

/** The owner's own limit. One that can't be read must stop the lab, never switch the limit off. */
export function parseLimit(text: string | undefined): number {
	if (text === undefined || text.trim() === '') return MAX_MONTHLY_DEFAULT;
	const percent = Number(text);
	if (!Number.isFinite(percent) || percent < 0 || percent > 100)
		throw new Error('LAB_MAX_MONTHLY_PERCENT must be a plain number from 0 to 100');
	return percent;
}

/** How long to pause after a 429. "Retry-After: 0" does not mean hammering the provider. */
export const limitPause = (retryAfterMs: number | null): number =>
	Math.min(Math.max(retryAfterMs ?? 20_000, 5000), 15 * 60_000);

export function updateLedger(ledger: Ledger | null, monthly: number, at: string): Ledger {
	if (!ledger) return { first: monthly, last: monthly, spent: 0, checkedAt: at };
	// A drop means a new month began: what is used now was used since then.
	const step = monthly >= ledger.last ? monthly - ledger.last : monthly;
	return { ...ledger, last: monthly, spent: ledger.spent + step, checkedAt: at };
}

/** SDD section 5. The order matters: a hard stop beats a wait. */
export function judge(allowance: Allowance, ledger: Ledger, maxMonthly: number): Verdict {
	const { rolling, weekly, monthly } = allowance;
	if (ledger.spent >= maxMonthly)
		return { kind: 'stop', why: `the lab's own limit of ${maxMonthly}% of the month is reached` };
	for (const [name, window] of [
		['weekly', weekly],
		['monthly', monthly]
	] as const)
		if (window.percent >= 90 || window.status === 'rate-limited')
			return { kind: 'stop', why: `the ${name} allowance is at ${window.percent}%` };
	if (rolling.percent >= 80 || rolling.status === 'rate-limited')
		return {
			kind: 'wait',
			until: rolling.resetsAt,
			why: `the 5-hour allowance is at ${rolling.percent}%`
		};
	return { kind: 'go' };
}

export const readLedger = (file: string): Ledger | null =>
	existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Ledger) : null;
export const writeLedger = (file: string, ledger: Ledger): void =>
	writeFileSync(file, JSON.stringify(ledger, null, '\t') + '\n');

/** DeepSeek's busy hours: weekdays 01:00-04:00 and 06:00-10:00 UTC. Returns ms to wait. */
export function peakWait(now: Date): number {
	const day = now.getUTCDay();
	if (day === 0 || day === 6) return 0;
	const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
	for (const [from, to] of [
		[60, 240],
		[360, 600]
	] as const)
		if (minutes >= from && minutes < to) return (to - minutes) * 60_000;
	return 0;
}
