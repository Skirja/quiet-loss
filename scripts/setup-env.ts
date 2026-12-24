// Writes apps/web/.env.local from the local Supabase. Local values only; safe to run again.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { root } from './lib/keys.ts';
import { run } from './lib/run.ts';

const file = join(root, 'apps/web/.env.local');
const old = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
const status = await run('pnpm exec supabase status --output json');
const start = status.output.indexOf('{');
if (status.code !== 0 || start < 0) {
	console.error('Local Supabase is not running. Start it as in ai_docs/SETUP.md section 3.');
	process.exit(1);
}
const info = JSON.parse(status.output.slice(start, status.output.lastIndexOf('}') + 1)) as Record<
	string,
	string
>;
const { API_URL, SECRET_KEY, PUBLISHABLE_KEY } = info;
if (!API_URL || !SECRET_KEY || !PUBLISHABLE_KEY)
	throw new Error('supabase status did not name the new keys');

// Secrets stay the same on a second run, so open accounts and rooms survive it.
const secret = (name: string) => old[name] || randomBytes(32).toString('hex');
const values: Record<string, string> = {
	SUPABASE_URL: API_URL,
	SUPABASE_SECRET_KEY: SECRET_KEY,
	PUBLIC_SUPABASE_URL: API_URL,
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
	RATE_LIMIT_SECRET: secret('RATE_LIMIT_SECRET'),
	CRON_SECRET: secret('CRON_SECRET'),
	ACCOUNT_COOKIE_SECRET: secret('ACCOUNT_COOKIE_SECRET'),
	CHATGPT_HOSTED_APPROVED: 'false',
	OPENAI_SIWC_CLIENT_ID: '',
	OPENAI_SIWC_CLIENT_SECRET: '',
	PUBLIC_SOURCE_URL: old.PUBLIC_SOURCE_URL ?? '',
	PUBLIC_TENSORPASS_SITE_KEY: old.PUBLIC_TENSORPASS_SITE_KEY ?? ''
};
writeFileSync(
	file,
	Object.entries(values)
		.map(([k, v]) => `${k}=${v}`)
		.join('\n') + '\n'
);
console.log(`Wrote apps/web/.env.local with ${Object.keys(values).length} values (not shown).`);
