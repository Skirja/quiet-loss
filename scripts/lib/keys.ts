// Reads .env.keys for programs. Values must never be printed, logged or returned to a report.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const root = fileURLToPath(new URL('../../', import.meta.url));

export const KEY_NAMES = [
	'OPENCODE_GO_API_KEY',
	'OPENAI_COMPATIBLE_BASE_URL',
	'OPENAI_COMPATIBLE_API_KEY'
] as const;
export type KeyName = (typeof KEY_NAMES)[number];

export function loadKeys(): Partial<Record<KeyName, string>> {
	const file = `${root}.env.keys`;
	const parsed: Record<string, string | undefined> = existsSync(file)
		? parseEnv(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
		: {};
	const keys: Partial<Record<KeyName, string>> = {};
	for (const name of KEY_NAMES) {
		const value = (process.env[name] ?? parsed[name])?.trim();
		if (value) keys[name] = value;
	}
	return keys;
}

/** Presence only, safe to print. */
export function keyPresence(): Record<KeyName, boolean> {
	const keys = loadKeys();
	return Object.fromEntries(KEY_NAMES.map((name) => [name, Boolean(keys[name])])) as Record<
		KeyName,
		boolean
	>;
}
