// Writes apps/web/.env.local for this machine. Safe to run again.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { root } from './lib/keys.ts';

const file = join(root, 'apps/web/.env.local');
const old = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
const values: Record<string, string> = {
	// The same on a second run, so connected accounts survive it.
	ACCOUNT_COOKIE_SECRET: old.ACCOUNT_COOKIE_SECRET || randomBytes(32).toString('hex'),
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
