// What the account cookie is made of: sealing, versions, purposes, sizes and ages.
import type { Cookies } from '@sveltejs/kit';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { StoredAccount } from '../src/lib/server/account-cookie.js';
import { Sealer } from '../src/lib/server/seal.js';

const SECRET = 'FIXTURE cookie secret, 32 characters or more';
const HTTP = new URL('http://127.0.0.1:5173/market');
const HTTPS = new URL('https://quiet-loss.test/market');

describe('Sealer', () => {
	const value = { secret: 'FIXTURE value – voilà', n: 1 };
	const sealed = new Sealer(SECRET, 'account').seal(value);

	test('opens what it sealed, and never writes the same thing twice', () => {
		const sealer = new Sealer(SECRET, 'account');
		expect(sealer.open(sealed)).toEqual(value);
		expect(sealer.seal(value)).not.toBe(sealer.seal(value));
		expect(sealed).toMatch(/^[\w-]+$/);
		expect(Buffer.from(sealed, 'base64url').toString('latin1')).not.toContain('FIXTURE');
	});

	test('a value sealed for one use can not be opened as another', () => {
		for (const purpose of ['pending', 'chatgpt-install', 'Account', 'account ', ''])
			expect(new Sealer(SECRET, purpose).open(sealed)).toBeNull();
		expect(new Sealer(`${SECRET}!`, 'account').open(sealed)).toBeNull();
	});

	test('the first byte is the version, and other versions are refused', () => {
		const bytes = Buffer.from(sealed, 'base64url');
		expect(bytes[0]).toBe(1);
		for (const version of [0, 2, 255]) {
			bytes[0] = version;
			expect(new Sealer(SECRET, 'account').open(bytes.toString('base64url'))).toBeNull();
		}
	});

	test('one changed bit anywhere, or a shorter text, opens nothing', () => {
		const sealer = new Sealer(SECRET, 'account');
		const good = Buffer.from(sealed, 'base64url');
		for (let at = 0; at < good.length; at++) {
			const changed = Buffer.from(good);
			changed.writeUInt8(changed.readUInt8(at) ^ (1 << (at % 8)), at);
			expect(sealer.open(changed.toString('base64url'))).toBeNull();
			expect(sealer.open(good.subarray(0, at).toString('base64url'))).toBeNull();
		}
		for (const text of ['', '.', 'not sealed', '💥']) expect(sealer.open(text)).toBeNull();
	});

	test('a short secret is refused', () => {
		expect(() => new Sealer('x'.repeat(31), 'account')).toThrow();
	});
});

/** A cookie jar that lives longer than one request, as a browser's does. */
class Jar {
	readonly values = new Map<string, string>();
	readonly options = new Map<string, Record<string, unknown>>();
	get = (name: string) => this.values.get(name);
	set = (name: string, value: string, options: Record<string, unknown>) => {
		this.options.set(name, options);
		if (options.maxAge === 0) this.values.delete(name);
		else this.values.set(name, value);
	};
	get cookies() {
		return this as unknown as Cookies;
	}
	get names() {
		return [...this.values.keys()];
	}
}

const account = (over: Partial<StoredAccount> = {}): StoredAccount => ({
	id: 'fixture-id',
	provider: 'openai',
	kind: 'key',
	secret: 'fake-ok-cookie-test',
	model: null,
	createdAt: 1_000_000,
	...over
});

async function load(secret = SECRET) {
	vi.resetModules();
	vi.doMock('$app/env/private', () => ({ ACCOUNT_COOKIE_SECRET: secret }));
	return import('../src/lib/server/account-cookie.js');
}

describe('the cookies', () => {
	let lib: Awaited<ReturnType<typeof load>>;
	let jar: Jar;
	beforeEach(async () => {
		lib = await load();
		jar = new Jar();
	});
	/** Random, so it can not be made smaller by accident. */
	const long = (bytes: number) => Array.from({ length: bytes }, (_, i) => (i * 7919) % 10).join('');

	test('a big account is split over numbered cookies of at most 3,500 bytes', () => {
		const big = account({ secret: long(6000), refresh: long(2000) });
		lib.writeAccount(jar.cookies, HTTP, big, big.createdAt);
		expect(jar.names).toEqual(['ql_account.0', 'ql_account.1', 'ql_account.2', 'ql_account.3']);
		for (const value of jar.values.values()) expect(value.length).toBeLessThanOrEqual(3500);
		expect(lib.readAccount(jar.cookies, HTTP, big.createdAt)).toEqual(big);
	});

	test('exactly one byte over the limit makes a second cookie', () => {
		const count = (size: number) => {
			const fresh = new Jar();
			const value = account({ secret: 'x'.repeat(size) });
			lib.writeAccount(fresh.cookies, HTTP, value, value.createdAt);
			expect(lib.readAccount(fresh.cookies, HTTP, value.createdAt)).toEqual(value);
			return [...fresh.values.values()].map((v) => v.length);
		};
		let size = 2300;
		while (count(size).length === 1) size++;
		const [first, second] = count(size);
		expect(first).toBe(3500);
		expect(second).toBeLessThanOrEqual(4);
		expect(count(size - 1)[0]).toBeGreaterThan(3490);
	});

	test('a smaller account leaves no old pieces behind', () => {
		lib.writeAccount(jar.cookies, HTTP, account({ secret: long(9000) }), 1_000_000);
		expect(jar.names.length).toBeGreaterThan(3);
		lib.writeAccount(jar.cookies, HTTP, account(), 1_000_000);
		expect(jar.names).toEqual(['ql_account.0']);
		expect(lib.readAccount(jar.cookies, HTTP, 1_000_000)).toEqual(account());
		lib.writeAccount(jar.cookies, HTTP, null);
		expect(jar.names).toEqual([]);
	});

	test('a missing or swapped piece opens nothing', () => {
		lib.writeAccount(jar.cookies, HTTP, account({ secret: long(6000) }), 1_000_000);
		const [a = '', b = '', c = ''] = jar.values.values();
		for (const pieces of [[a, b], [a], [b, a, c], [a, c, b]]) {
			const other = new Jar();
			pieces.forEach((piece, i) => other.values.set(`ql_account.${i}`, piece));
			expect(lib.readAccount(other.cookies, HTTP, 1_000_000)).toBeNull();
		}
	});

	test('an account that can not fit is an error, not half an account', () => {
		expect(() =>
			lib.writeAccount(jar.cookies, HTTP, account({ secret: long(14_000) }), 1_000_000)
		).toThrow();
		expect(jar.names).toEqual([]);
	});

	test('a pending sign-in put in the account cookie is not an account, and the reverse', () => {
		const pending = { kind: 'opencode', deviceCode: 'd', interval: 5, expiresAt: 9e15 } as const;
		lib.writePending(jar.cookies, HTTP, pending);
		lib.writeAccount(jar.cookies, HTTP, account({ createdAt: Date.now() }));
		const [p = '', a = ''] = ['ql_pending.0', 'ql_account.0'].map((n) => jar.values.get(n));
		expect(lib.readPending(jar.cookies, HTTP)).toEqual(pending);
		jar.values.set('ql_account.0', p);
		jar.values.set('ql_pending.0', a);
		jar.values.set('ql_chatgpt.0', a);
		expect(lib.readAccount(jar.cookies, HTTP)).toBeNull();
		expect(lib.readPending(jar.cookies, HTTP)).toBeNull();
		expect(lib.readInstall(jar.cookies, HTTP)).toBeNull();
	});

	test('12 hours from the first moment, however often it is written again', () => {
		const HOURS = 3_600_000;
		const stored = account();
		const at = (hours: number) => stored.createdAt + hours * HOURS;
		lib.writeAccount(jar.cookies, HTTP, stored, at(0));
		expect(jar.options.get('ql_account.0')?.maxAge).toBe(43_200);
		lib.writeAccount(jar.cookies, HTTP, stored, at(11));
		expect(jar.options.get('ql_account.0')?.maxAge).toBe(3600);
		expect(lib.readAccount(jar.cookies, HTTP, at(12) - 1)).toEqual(stored);
		expect(lib.readAccount(jar.cookies, HTTP, at(12))).toBeNull();
	});

	test('names and flags on https and http', () => {
		const flags = { path: '/', httpOnly: true, sameSite: 'lax' };
		lib.writeAccount(jar.cookies, HTTPS, account(), 1_000_000);
		lib.writeAccount(jar.cookies, HTTP, account(), 1_000_000);
		expect(jar.names).toEqual(['__Host-ql_account.0', 'ql_account.0']);
		expect(jar.options.get('__Host-ql_account.0')).toMatchObject({ ...flags, secure: true });
		expect(jar.options.get('ql_account.0')).toMatchObject({ ...flags, secure: false });
		expect(jar.options.get('__Host-ql_account.0')).not.toHaveProperty('domain');
	});

	test('without a secret nothing is read', async () => {
		lib.writeAccount(jar.cookies, HTTP, account(), 1_000_000);
		const off = await load('');
		expect(off.accountsEnabled).toBe(false);
		expect(off.readAccount(jar.cookies, HTTP, 1_000_000)).toBeNull();
	});
});
