// Starts the built site for a script and makes sure that it is this one that answers.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { root } from './keys.ts';
import { killTree, watch } from './run.ts';

const PORT = 4173;

const portIsFree = () =>
	new Promise<boolean>((resolve) => {
		const probe = createServer();
		probe.once('error', () => resolve(false));
		probe.listen(PORT, '127.0.0.1', () => probe.close(() => resolve(true)));
	});

export interface Preview {
	site: string;
	log(): string;
	stop(): void;
}

/** An older server on this port would get the owner's key and be tested in place of the new build. */
export async function startPreview(env: Record<string, string> = {}): Promise<Preview> {
	if (!existsSync(join(root, 'apps/web/.svelte-kit/output/server/index.js')))
		throw new Error('Build the site first: pnpm --filter web build');
	if (!(await portIsFree())) throw new Error(`Port ${PORT} is in use. Stop that server first.`);
	const server = spawn('pnpm exec vite preview', {
		cwd: join(root, 'apps/web'),
		shell: true,
		windowsHide: true,
		detached: process.platform !== 'win32',
		env: { ...process.env, ...env }
	});
	watch(server);
	let log = '';
	let ended = false;
	const collect = (chunk: Buffer) => (log += chunk.toString());
	server.stdout.on('data', collect);
	server.stderr.on('data', collect);
	server.on('exit', () => (ended = true));
	const site = `http://127.0.0.1:${PORT}`;
	const stop = () => killTree(server);
	for (let i = 0; i < 60 && !ended; i++) {
		const up = await fetch(site).then(
			(r) => r.status < 500,
			() => false
		);
		if (up && !ended) return { site, log: () => log, stop };
		await new Promise((r) => setTimeout(r, 500));
	}
	stop();
	throw new Error(`The site did not start:\n${log.slice(-800)}`);
}
