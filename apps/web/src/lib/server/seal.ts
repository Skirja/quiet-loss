import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const VERSION = 1;

/**
 * AES-256-GCM with a version byte. `purpose` is authenticated, so a value sealed for one use can
 * not be replayed as another.
 */
export class Sealer {
	readonly #key: Buffer;
	readonly #purpose: Buffer;

	constructor(secret: string, purpose: string) {
		if (secret.length < 32) throw new Error('The secret is too short');
		this.#key = Buffer.from(hkdfSync('sha256', secret, 'quiet-loss', purpose, 32));
		this.#purpose = Buffer.from(`${VERSION}|${purpose}`);
	}

	seal(value: unknown): string {
		const nonce = randomBytes(12);
		const cipher = createCipheriv('aes-256-gcm', this.#key, nonce).setAAD(this.#purpose);
		const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
		return Buffer.concat([Buffer.from([VERSION]), nonce, cipher.getAuthTag(), body]).toString(
			'base64url'
		);
	}

	/** null for anything that was not sealed by us, whatever is wrong with it. */
	open(text: string): unknown {
		try {
			const bytes = Buffer.from(text, 'base64url');
			if (bytes[0] !== VERSION || bytes.length < 30) return null;
			const decipher = createDecipheriv('aes-256-gcm', this.#key, bytes.subarray(1, 13), {
				authTagLength: 16
			})
				.setAAD(this.#purpose)
				.setAuthTag(bytes.subarray(13, 29));
			const body = Buffer.concat([decipher.update(bytes.subarray(29)), decipher.final()]);
			return JSON.parse(body.toString('utf8')) as unknown;
		} catch {
			return null;
		}
	}
}
