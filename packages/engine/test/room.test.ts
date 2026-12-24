import { describe, expect, test } from 'vitest';
import {
	act,
	HUMAN_MS,
	newRoom,
	ROOM_MS,
	settle,
	TURN_MS,
	viewFor,
	type RoomMessage,
	type RoomState,
	type Side
} from '../src/index.ts';

const seal = 'a'.repeat(64);
const room = () =>
	newRoom({ item: 'shy-lamp', host: 'buyer', joinHash: 'J', tokenHash: 'T1', now: 0 });
const join: RoomMessage = { type: 'join', codeHash: 'J', tokenHash: 'T2' };

function run(state: RoomState, steps: [Side | null, RoomMessage][], now = 1): RoomState {
	for (const [side, message] of steps) {
		const result = act(state, side, message, now);
		if (!result.ok) throw new Error(`${message.type}: ${result.error}`);
		state = result.state;
	}
	return state;
}
const move = (
	n: number,
	action: 'offer' | 'accept' | 'walk',
	price: number | null
): RoomMessage => ({
	type: 'move',
	n,
	move: { say: 'Hi.', action, price }
});
const sealed = () =>
	run(room(), [
		[null, join],
		['buyer', { type: 'seal', seal, agent: 'Go, hy4-flash' }],
		['seller', { type: 'seal', seal, agent: 'x' }]
	]);
const tentative = () =>
	run(sealed(), [
		['seller', move(1, 'offer', 60)],
		['buyer', move(2, 'accept', null)]
	]);
const shaken = () =>
	run(tentative(), [
		['seller', { type: 'shake' }],
		['buyer', { type: 'shake' }]
	]);

describe('room', () => {
	test('the whole happy path: both say yes before any number is sent', () => {
		let state = shaken();
		const reveal = (limit: number): RoomMessage => ({
			type: 'reveal',
			limit,
			nonce: 'n',
			matches: true
		});
		expect(act(state, 'seller', reveal(30), 1)).toEqual({ ok: false, error: 'wrong_phase' });
		state = run(state, [['seller', { type: 'open' }]]);
		expect(viewFor(state, 'buyer', 1).opening).toEqual({ seller: true, buyer: false });
		expect(act(state, 'seller', reveal(30), 1)).toEqual({ ok: false, error: 'wrong_phase' });
		state = run(state, [
			['buyer', { type: 'open' }],
			['seller', reveal(30)]
		]);
		expect(state.phase).toBe('shaken');
		expect(viewFor(state, 'buyer', 1)).toMatchObject({
			limits: null,
			revealed: { seller: true, buyer: false }
		});
		expect(JSON.stringify(viewFor(state, 'buyer', 1))).not.toContain('30');
		state = run(state, [['buyer', reveal(70)]]);
		expect(state.phase).toBe('revealed');
		expect(viewFor(state, 'buyer', 1).limits).toEqual({ seller: 30, buyer: 70 });
	});

	test('a number that arrived is forgotten when the other one never comes', () => {
		const half = run(shaken(), [
			['seller', { type: 'open' }],
			['buyer', { type: 'open' }],
			['seller', { type: 'reveal', limit: 30, nonce: 'n', matches: true }]
		]);
		for (const state of [
			settle(half, 1 + TURN_MS),
			run(half, [['buyer', { type: 'stop' }]]),
			run(half, [['buyer', { type: 'keep' }]])
		])
			expect(state).toMatchObject({ phase: 'kept_secret', opened: { seller: null, buyer: null } });
	});

	test('a deal needs both people', () => {
		expect(run(tentative(), [['seller', { type: 'shake' }]]).phase).toBe('tentative');
		expect(run(tentative(), [['buyer', { type: 'decline' }]])).toMatchObject({
			phase: 'ended',
			reason: 'declined'
		});
	});

	test('one person keeping the secret hides both limits', () => {
		const state = run(shaken(), [
			['seller', { type: 'open' }],
			['buyer', { type: 'keep' }]
		]);
		expect(state).toMatchObject({ phase: 'kept_secret', opened: { seller: null, buyer: null } });
	});

	test('a limit that does not match its seal is refused', () => {
		const ready = run(shaken(), [
			['seller', { type: 'open' }],
			['buyer', { type: 'open' }]
		]);
		expect(
			act(ready, 'seller', { type: 'reveal', limit: 30, nonce: 'n', matches: false }, 1)
		).toEqual({ ok: false, error: 'bad_seal' });
	});

	test.each<[string, () => RoomState, Side | null, RoomMessage]>([
		['wrong_code', room, null, { ...join, codeHash: 'X' }],
		['full', sealed, null, { ...join, tokenHash: 'T3' }],
		['not_your_turn', sealed, 'buyer', move(1, 'offer', 5)],
		['bad_move', sealed, 'seller', move(1, 'accept', null)],
		['bad_move', sealed, 'seller', move(1, 'offer', 0)],
		['bad_move', sealed, 'seller', move(1, 'offer', 1.5)],
		['bad_move', sealed, 'seller', move(1, 'walk', 5)],
		['wrong_phase', sealed, 'seller', { type: 'shake' }],
		[
			'bad_seal',
			() => run(room(), [[null, join]]),
			'buyer',
			{ type: 'seal', seal: 'zz', agent: '' }
		]
	])('refuses with %s', (error, state, side, message) => {
		const result = act(state(), side, message, 1);
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.error).toBe(error);
	});

	test('the same move sent twice counts once', () => {
		const state = run(sealed(), [['seller', move(1, 'offer', 60)]]);
		expect(act(state, 'seller', move(1, 'offer', 50), 2)).toEqual({
			ok: false,
			error: 'already_done'
		});
	});

	test('90 silent seconds end the game', () => {
		expect(settle(sealed(), 1 + TURN_MS - 1).phase).toBe('haggling');
		expect(settle(sealed(), 1 + TURN_MS)).toMatchObject({
			phase: 'ended',
			reason: 'left',
			endedBy: 'seller'
		});
	});

	test('after the handshake the deal stands even when somebody leaves', () => {
		expect(settle(shaken(), 1 + HUMAN_MS)).toMatchObject({ phase: 'kept_secret', price: 60 });
		expect(run(shaken(), [['seller', { type: 'stop' }]])).toMatchObject({
			phase: 'kept_secret',
			price: 60
		});
	});

	test('a room closes after two hours', () => {
		expect(act(room(), null, join, ROOM_MS)).toEqual({ ok: false, error: 'closed' });
		expect(settle(room(), ROOM_MS).phase).toBe('ended');
	});

	test('a late action gets the outcome, not an error', () => {
		const late = act(sealed(), 'seller', move(1, 'offer', 60), 1 + TURN_MS);
		expect(late).toMatchObject({
			ok: true,
			state: { phase: 'ended', reason: 'left', endedBy: 'seller', game: { turns: [] } }
		});
		expect(act(shaken(), 'buyer', { type: 'open' }, 1 + HUMAN_MS)).toMatchObject({
			ok: true,
			state: { phase: 'kept_secret', price: 60, willing: { buyer: false } }
		});
	});

	test('nothing changes once a room is over', () => {
		const over = run(sealed(), [['buyer', { type: 'stop' }]]);
		for (const message of [move(1, 'offer', 60), { type: 'stop' }, { type: 'shake' }] as const) {
			const result = act(over, 'seller', message, 5);
			expect(result.ok && result.state).toBe(over);
		}
		expect(act(over, null, { ...join, tokenHash: 'T3' }, 5)).toEqual({ ok: false, error: 'full' });
		const never = run(room(), [['buyer', { type: 'stop' }]]);
		expect(act(never, null, join, 5)).toEqual({ ok: false, error: 'closed' });
	});

	test('joining again with the same token gives the same seat back', () => {
		const joined = run(room(), [[null, join]]);
		const again = act(joined, null, join, 2);
		expect(again.ok && again.state).toBe(joined);
		expect(act(joined, null, { ...join, tokenHash: 'T3' }, 2)).toEqual({
			ok: false,
			error: 'full'
		});
	});

	test('the view never carries tokens or the join hash', () => {
		const text = JSON.stringify(viewFor(sealed(), 'buyer', 1));
		for (const secret of ['"J"', 'T1', 'T2', 'joinHash', 'tokens'])
			expect(text).not.toContain(secret);
	});

	test('two lost turns in a row fail', () => {
		const state = run(sealed(), [
			['seller', { type: 'move', n: 1, move: null }],
			['buyer', { type: 'move', n: 2, move: null }]
		]);
		expect(state).toMatchObject({ phase: 'ended', reason: 'failed' });
	});
});
