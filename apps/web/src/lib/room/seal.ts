import type { Side } from '@quiet-loss/engine';

const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export const randomHex = (bytes: number): string =>
	hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (text: string): Promise<string> =>
	hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));

/**
 * A promise about a limit that gives nothing away. The nonce matters: limits have few possible
 * values, so without it anyone could try them all.
 */
export const sealLimit = (
	room: string,
	side: Side,
	limit: number,
	nonce: string
): Promise<string> => sha256(`quiet-loss/v1|${room}|${side}|${limit}|${nonce}`);

/** The invite code itself never reaches the server. These two are all it gets. */
export const roomIdOf = async (code: string): Promise<string> =>
	(await sha256(`room|${code}`)).slice(0, 32);
export const joinHashOf = (code: string): Promise<string> => sha256(`join|${code}`);
