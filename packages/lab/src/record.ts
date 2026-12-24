import { existsSync, readFileSync, truncateSync } from 'node:fs';
import type { End, Mode, Side, Turn } from '@quiet-loss/engine';
import type { Strength, StyleName } from './plans/index.ts';

export interface Call {
	side: Side;
	turn: number;
	attempt: number;
	returned_model: string;
	provider: string;
	in: number | null;
	out: number | null;
	reasoning: number | null;
	cache_read: number | null;
	cache_write_5m: number | null;
	cache_write_1h: number | null;
	/** List price. Nothing is paid beyond the owner's plan. */
	usd: number | null;
	ms: number;
	/** Network attempts before this answer arrived. 1 means it worked the first time. */
	tries: number;
	finish: string;
	/** Kept only when the answer could not be read, so failures can be checked. */
	unread?: string;
}

export interface RecordedPlayer {
	model: string;
	strength: Strength;
	style: StyleName;
	mode: Mode;
}

/** One line of data/raw/<plan>.jsonl. Written once, never edited. */
export interface Row {
	id: string;
	plan: string;
	schema: 1;
	item: string;
	cell: string;
	rep: number;
	seller: RecordedPlayer;
	buyer: RecordedPlayer;
	turns: Turn[];
	end: End;
	calls: Call[];
	prompt_hash: string;
	git: string;
	started: string;
	finished: string;
}

/** Cuts off a last line that was only half written, so the next one starts clean. */
export function dropHalfLine(file: string): void {
	if (!existsSync(file)) return;
	const bytes = readFileSync(file);
	const end = bytes.lastIndexOf(10) + 1;
	if (end < bytes.length) truncateSync(file, end);
}

export function readRows(file: string): Row[] {
	if (!existsSync(file)) return [];
	const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
	const rows = new Map<string, Row>();
	for (const [i, line] of lines.entries()) {
		try {
			const row = JSON.parse(line) as Row;
			if (!rows.has(row.id)) rows.set(row.id, row);
		} catch {
			// Only the last line can be half written, when the machine stopped mid-write.
			if (i !== lines.length - 1) throw new Error(`${file}: line ${i + 1} is damaged`);
		}
	}
	return [...rows.values()];
}
