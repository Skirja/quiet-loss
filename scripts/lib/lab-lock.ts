// Whoever uses the two OpenCode Go lanes writes its pid here, so nothing else calls Go meanwhile.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { root } from './keys.ts';

export const LAB_LOCK = join(root, '.tmp', 'lab.pid');

export function labIsRunning(lock = LAB_LOCK): boolean {
	if (!existsSync(lock)) return false;
	const pid = Number(readFileSync(lock, 'utf8'));
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}

/** Takes both lanes, or throws when somebody else has them. Call the result to give them back. */
export function takeLanes(lock = LAB_LOCK): () => void {
	const mine = String(process.pid);
	const take = () => {
		try {
			// Fails when the file exists, so of two programs only one gets it.
			writeFileSync(lock, mine, { flag: 'wx' });
			return true;
		} catch {
			return false;
		}
	};
	mkdirSync(dirname(lock), { recursive: true });
	if (!take() && !(clearStale(lock) && take()))
		throw new Error('Both OpenCode Go lanes are in use. Try again later.');
	return () => {
		if (existsSync(lock) && readFileSync(lock, 'utf8') === mine) rmSync(lock, { force: true });
	};
}

/** Moves away the lock of a process that was killed. False when its owner is alive after all. */
function clearStale(lock: string): boolean {
	if (labIsRunning(lock)) return false;
	const aside = `${lock}.${process.pid}`;
	try {
		renameSync(lock, aside);
	} catch {
		return true; // Somebody else has just moved it.
	}
	// Between the look and the move, another program may have put its own lock there.
	const alive = labIsRunning(aside);
	if (alive) renameSync(aside, lock);
	else rmSync(aside, { force: true });
	return !alive;
}
