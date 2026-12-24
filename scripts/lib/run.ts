import { spawn } from 'node:child_process';
import { root } from './keys.ts';

export interface RunResult {
	code: number;
	output: string;
	ms: number;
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
			windowsHide: true
		});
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
					child.kill();
				}, options.timeoutMs)
			: undefined;
		child.on('close', (code) => {
			clearTimeout(timer);
			resolve({ code: code ?? 1, output, ms: Date.now() - started });
		});
	});
}
