import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { root } from './keys.ts';

export interface RunResult {
	code: number;
	output: string;
	ms: number;
}

const running = new Set<ChildProcess>();
/** Ends this child with the script, also after Ctrl-C: a process group of its own does not hear that. */
export function watch(child: ChildProcess): void {
	if (!running.size)
		for (const [signal, code] of [
			['SIGINT', 130],
			['SIGTERM', 143]
		] as const)
			process.once(signal, () => {
				for (const one of running) killTree(one);
				process.exit(code);
			});
	running.add(child);
	child.on('exit', () => running.delete(child));
}

/**
 * A shell passes no signal on, so everything it started has to be ended with it. Waits until that is
 * done: a script that ends right afterwards would otherwise take taskkill down with it.
 */
export function killTree(child: ChildProcess): void {
	if (child.pid === undefined) return;
	if (process.platform === 'win32')
		spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true });
	else
		try {
			process.kill(-child.pid, 'SIGKILL');
		} catch {
			// Already gone.
		}
}

/** Runs one shell command from the repo root and collects its output. */
export function run(
	command: string,
	options: { echo?: boolean; env?: Record<string, string>; timeoutMs?: number } = {}
): Promise<RunResult> {
	const started = Date.now();
	return new Promise((resolve) => {
		const child = spawn(command, {
			cwd: root,
			shell: true,
			env: { ...process.env, ...options.env },
			windowsHide: true,
			// A group of its own, so that killTree can reach all of it.
			detached: process.platform !== 'win32'
		});
		watch(child);
		let output = '';
		const collect = (chunk: Buffer) => {
			output += chunk.toString('utf8');
			if (options.echo) process.stdout.write(chunk);
		};
		child.stdout.on('data', collect);
		child.stderr.on('data', collect);
		const timer = options.timeoutMs
			? setTimeout(() => {
					output += `\n[timed out after ${options.timeoutMs} ms]`;
					killTree(child);
					resolve({ code: 1, output, ms: Date.now() - started });
				}, options.timeoutMs)
			: undefined;
		child.on('close', (code) => {
			clearTimeout(timer);
			resolve({ code: code ?? 1, output, ms: Date.now() - started });
		});
	});
}
