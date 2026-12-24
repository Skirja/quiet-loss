// Looks for secrets and for made-up data where neither may be.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { loadKeys, root } from './keys.ts';

const PATTERNS: [string, RegExp][] = [
	['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{16,}/],
	['Supabase service JWT', /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
	['OpenCode key', /\boc_sk_(?!test|fake|mock)[A-Za-z0-9_-]{16,}/],
	['OpenAI style key', /\bsk-(?!test|fake|mock)[A-Za-z0-9_-]{24,}/],
	['Google API key', /\bAIza[A-Za-z0-9_-]{35}/],
	['Private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/]
];

export interface Finding {
	where: string;
	what: string;
}

export function findSecrets(text: string, where: string, ownerValues: string[]): Finding[] {
	const findings: Finding[] = [];
	for (const [what, pattern] of PATTERNS) if (pattern.test(text)) findings.push({ where, what });
	for (const value of ownerValues)
		if (text.includes(value)) findings.push({ where, what: 'a value from .env.keys' });
	return findings;
}

/** Real key values, used only for searching. URLs are not secret. */
export function ownerSecrets(): string[] {
	const keys = loadKeys();
	return [keys.OPENCODE_GO_API_KEY, keys.OPENAI_COMPATIBLE_API_KEY].filter(
		(v): v is string => typeof v === 'string' && v.length >= 8
	);
}

/** Every file once. A build has many links to the same function, and following each takes minutes. */
export function* walk(dir: string, seen = new Set<string>()): Generator<string> {
	if (!existsSync(dir)) return;
	const real = realpathSync(dir);
	if (seen.has(real)) return;
	seen.add(real);
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) yield* walk(path, seen);
		else yield path;
	}
}

const BINARY = /\.(woff2?|png|jpe?g|webp|ico|gz|br|wasm|zip)$/i;

export function scanFiles(
	paths: Iterable<string>,
	check: (text: string, where: string) => Finding[]
): Finding[] {
	const findings: Finding[] = [];
	for (const path of paths) {
		if (BINARY.test(path)) continue;
		findings.push(...check(readFileSync(path, 'utf8'), relative(root, path).replaceAll('\\', '/')));
	}
	return findings;
}

export const BUILD_DIRS = ['apps/web/.svelte-kit/output', 'apps/web/.vercel/output'].map((d) =>
	join(root, d)
);

/** Things that must never be in a production build. */
export function findDevLeftovers(text: string, where: string): Finding[] {
	const findings: Finding[] = [];
	if (text.includes('FIXTURE')) findings.push({ where, what: 'FIXTURE data' });
	if (text.includes('QUIET_LOSS_MOCK_WALLET')) findings.push({ where, what: 'the mock wallet' });
	return findings;
}
