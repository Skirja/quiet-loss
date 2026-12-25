// Prints what this machine has. Key values are never printed, only whether they exist.
import { keyPresence } from './lib/keys.ts';
import { run } from './lib/run.ts';

const first = (text: string) => text.trim().split(/\r?\n/).at(-1)?.trim() ?? '';
const rows: [string, string, string][] = [];

rows.push(['Node', process.version, 'ok']);
for (const [name, command] of [
	['pnpm', 'pnpm --version'],
	['git', 'git --version']
] as const) {
	const result = await run(command);
	rows.push([name, first(result.output), result.code === 0 ? 'ok' : 'missing']);
}
for (const [name, present] of Object.entries(keyPresence()))
	rows.push([name, '(value hidden)', present ? 'present' : 'absent']);

const width = (i: 0 | 1) => Math.max(...rows.map((r) => r[i].length));
for (const [a, b, c] of rows) console.log(`${a.padEnd(width(0))}  ${b.padEnd(width(1))}  ${c}`);
