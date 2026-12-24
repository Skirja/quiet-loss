// The lab writes its pid here while it runs, so nothing else uses its two OpenCode Go lanes.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './keys.ts';

export const LAB_LOCK = join(root, '.tmp', 'lab.pid');

export function labIsRunning(): boolean {
	if (!existsSync(LAB_LOCK)) return false;
	const pid = Number(readFileSync(LAB_LOCK, 'utf8'));
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}
