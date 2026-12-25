// The one command that proves the state of the repo.
//   node scripts/verify.ts                everything
//   node scripts/verify.ts --only check   types, lint, unit, secrets, fixtures
//   node scripts/verify.ts --only db      migrations and pgTAP
//   node scripts/verify.ts --only e2e     build, then Playwright and axe
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { labIsRunning } from './lib/lab-lock.ts';
import { keyPresence, root } from './lib/keys.ts';
import { run } from './lib/run.ts';
import {
	BUILD_DIRS,
	findDevLeftovers,
	findSecrets,
	ownerSecrets,
	scanFiles,
	walk,
	type Finding
} from './lib/scan.ts';

type Status = 'PASS' | 'FAIL' | 'SKIPPED';
interface Outcome {
	status: Status;
	detail: string;
}
interface Step {
	name: string;
	group: 'check' | 'build' | 'db' | 'e2e' | 'smoke';
	go(): Promise<Outcome>;
}

const lastLines = (text: string, n: number) => text.trim().split(/\r?\n/).slice(-n).join('\n');
// eslint-disable-next-line no-control-regex
const plain = (text: string) => text.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '');

async function command(
	cmd: string,
	summary?: RegExp,
	env?: Record<string, string>
): Promise<Outcome> {
	const result = await run(cmd, { timeoutMs: 20 * 60_000, ...(env ? { env } : {}) });
	const output = plain(result.output);
	if (result.code !== 0) {
		console.log(lastLines(output, 80));
		return { status: 'FAIL', detail: `exit ${result.code}: ${cmd}` };
	}
	const found = summary
		? [...output.matchAll(new RegExp(summary, 'gm'))].map((m) => m[0].trim())
		: [];
	return { status: 'PASS', detail: found.join('; ') };
}

function report(findings: Finding[], ok: string): Outcome {
	for (const f of findings.slice(0, 40)) console.log(`  ${f.where}: ${f.what}`);
	return findings.length
		? { status: 'FAIL', detail: `${findings.length} findings` }
		: { status: 'PASS', detail: ok };
}

const dockerUp = async () =>
	(await run('docker info --format ok', { timeoutMs: 30_000 })).code === 0;
const supabaseUp = () =>
	fetch('http://127.0.0.1:54321/rest/v1/', { signal: AbortSignal.timeout(4000) }).then(
		(r) => r.status < 500,
		() => false
	);
const hasTests = (dir: string, suffix: string) =>
	existsSync(join(root, dir)) &&
	readdirSync(join(root, dir), { recursive: true }).some((f) => String(f).endsWith(suffix));

let built = false;
async function build(): Promise<Outcome> {
	const outcome = await command('pnpm --filter web build', /✓ built in .*/);
	built = outcome.status === 'PASS';
	return outcome;
}

const steps: Step[] = [
	{ name: 'Format', group: 'check', go: () => command('pnpm exec prettier --check .') },
	{
		name: 'Types',
		group: 'check',
		go: async () => {
			const parts = [
				'pnpm exec tsc -p packages/engine',
				'pnpm exec tsc -p .',
				'pnpm --filter web check'
			];
			for (const part of parts) {
				const outcome = await command(part);
				if (outcome.status !== 'PASS') return outcome;
			}
			return { status: 'PASS', detail: 'engine, packages, scripts, web' };
		}
	},
	{
		name: 'Lint',
		group: 'check',
		go: () => command('pnpm exec eslint . && pnpm --filter web exec eslint .')
	},
	{
		name: 'Unit and property tests',
		group: 'check',
		go: () =>
			command(
				'pnpm exec vitest run && pnpm --filter web exec vitest run --passWithNoTests',
				/^\s*(Test Files|Tests) .*/
			)
	},
	{
		name: 'Secret scan',
		group: 'check',
		go: async () => {
			// -z: git quotes unusual names otherwise, and a quoted name is not found on disk.
			const listed = await run('git ls-files -z --cached --others --exclude-standard');
			const files = listed.output
				.split('\0')
				.filter(Boolean)
				.map((f) => join(root, f))
				.filter(existsSync);
			const owner = ownerSecrets();
			const findings = scanFiles(files, (text, where) => findSecrets(text, where, owner));
			const history = await run('git log -p --all --no-color');
			// A scan that could not read anything has found nothing, which is not the same as clean.
			if (listed.code !== 0 || history.code !== 0 || !files.length || !history.output)
				return { status: 'FAIL', detail: 'git did not answer, so nothing was scanned' };
			findings.push(...findSecrets(history.output, 'git history', owner));
			if ((await run('git ls-files .env.keys apps/web/.env.local')).output.trim())
				findings.push({ where: 'git', what: 'a key file is tracked' });
			// `vercel deploy` does not read .gitignore.
			const ignore = join(root, '.vercelignore');
			if (!existsSync(ignore) || !/^\.env\*$/m.test(readFileSync(ignore, 'utf8')))
				findings.push({ where: '.vercelignore', what: 'the key file would be uploaded' });
			return report(findings, `${files.length} files and the git history are clean`);
		}
	},
	{
		name: 'Production build',
		group: 'build',
		go: build
	},
	{
		name: 'Build contents (secrets, FIXTURE, mocks)',
		group: 'build',
		go: () => {
			if (!built) return Promise.resolve({ status: 'FAIL', detail: 'no build to test' });
			const owner = ownerSecrets();
			const files = BUILD_DIRS.flatMap((d) => [...walk(d)]);
			const findings = scanFiles(files, (text, where) => [
				...findSecrets(text, where, owner),
				...findDevLeftovers(text, where)
			]);
			return Promise.resolve(report(findings, `${files.length} files are clean`));
		}
	},
	{
		name: 'Database (migrations, pgTAP)',
		group: 'db',
		go: async () => {
			if (!hasTests('supabase/tests', '.sql'))
				return { status: 'SKIPPED', detail: 'no migrations yet (M7)' };
			if (!(await dockerUp())) return { status: 'SKIPPED', detail: 'Docker is not running' };
			if (!(await supabaseUp()))
				return { status: 'SKIPPED', detail: 'local Supabase is not running' };
			const reset = await command('pnpm exec supabase db reset --local');
			if (reset.status !== 'PASS') return reset;
			return command('pnpm exec supabase test db --local', /^(Files=.*|Result: .*)/);
		}
	},
	{
		name: 'End to end and axe',
		group: 'e2e',
		go: async () => {
			if (!hasTests('apps/web/e2e', '.e2e.ts'))
				return { status: 'SKIPPED', detail: 'no tests yet (M4)' };
			if (!built) return { status: 'FAIL', detail: 'no build to test' };
			const db = await supabaseUp();
			// One run for each screen size. Each starts its own server, and with it a new hour of the limit
			// on connecting accounts: together the tests connect more than one address may.
			const outcome: Outcome = { status: 'PASS', detail: '' };
			for (const project of ['desktop', 'phone']) {
				const one = await command(
					`pnpm --filter web exec playwright test --project=${project}`,
					/^\s*\d+ (passed|skipped|flaky|failed).*/,
					{ QL_SUPABASE: db ? '1' : '' }
				);
				if (one.status !== 'PASS') outcome.status = 'FAIL';
				outcome.detail += `${outcome.detail && '; '}${project}: ${one.detail}`;
			}
			if (!db) outcome.detail += '; two-player tests skipped, local Supabase is not running';
			return outcome;
		}
	},
	{
		name: 'ai:smoke (real provider)',
		group: 'smoke',
		go: () => {
			if (!existsSync(join(root, 'scripts/ai-smoke.ts')))
				return Promise.resolve({ status: 'SKIPPED', detail: 'not written yet (M2)' });
			if (!keyPresence().OPENCODE_GO_API_KEY)
				return Promise.resolve({ status: 'SKIPPED', detail: 'OPENCODE_GO_API_KEY is absent' });
			if (labIsRunning())
				return Promise.resolve({
					status: 'SKIPPED',
					detail: 'the lab is using both OpenCode Go lanes'
				});
			return command('node scripts/ai-smoke.ts', /^Summary: .*/);
		}
	}
];

const only = process.argv[process.argv.indexOf('--only') + 1];
const wanted = process.argv.includes('--only')
	? { check: ['check'], db: ['db'], e2e: ['build', 'e2e'], smoke: ['smoke'] }[only ?? '']
	: undefined;
if (process.argv.includes('--only') && !wanted) throw new Error(`Unknown group: ${only}`);

const results: { name: string; status: Status; detail: string; ms: number }[] = [];
for (const step of steps) {
	if (wanted && !wanted.includes(step.group)) continue;
	const started = Date.now();
	console.log(`\n── ${step.name}`);
	let outcome: Outcome;
	try {
		outcome = await step.go();
	} catch (error) {
		outcome = { status: 'FAIL', detail: error instanceof Error ? error.message : String(error) };
	}
	results.push({ name: step.name, ...outcome, ms: Date.now() - started });
	console.log(`   ${outcome.status}${outcome.detail ? ` – ${outcome.detail}` : ''}`);
}

const pad = Math.max(...results.map((r) => r.name.length));
console.log('\nSUMMARY');
for (const r of results)
	console.log(
		`${r.status.padEnd(8)}  ${r.name.padEnd(pad)}  ${(r.ms / 1000).toFixed(1).padStart(6)} s  ${r.detail}`
	);
const count = (s: Status) => results.filter((r) => r.status === s).length;
console.log(`\n${count('PASS')} PASS, ${count('FAIL')} FAIL, ${count('SKIPPED')} SKIPPED`);
for (const r of results.filter((r) => r.status === 'SKIPPED'))
	console.log(`SKIPPED ${r.name}: ${r.detail}`);
process.exitCode = count('FAIL') ? 1 : 0;
