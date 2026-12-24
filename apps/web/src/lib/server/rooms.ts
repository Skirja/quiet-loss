import { createHash, randomBytes } from 'node:crypto';
import {
	act,
	isItemId,
	newRoom,
	otherSide,
	settle,
	viewFor,
	type RoomError,
	type RoomMessage,
	type RoomState,
	type Side
} from '@quiet-loss/engine';
import * as v from 'valibot';
import { sealLimit } from '#lib/room/seal.js';
import type { Database } from './database.types.js';
import { database } from './supabase.js';

type StoredState = Database['public']['Tables']['rooms']['Insert']['state'];

export const MAX_ROOM_BYTES = 2048;
const hash64 = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/));
const price = v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(9999)));

export const CreateBody = v.strictObject({
	id: v.pipe(v.string(), v.regex(/^[a-f0-9]{32}$/)),
	joinHash: hash64,
	item: v.pipe(v.string(), v.check(isItemId, 'Unknown item')),
	side: v.picklist(['seller', 'buyer'])
});

export const ActBody = v.strictObject({
	version: v.pipe(v.number(), v.integer(), v.minValue(0)),
	message: v.variant('type', [
		// The guest's browser makes its own token, so a lost reply can be asked for again.
		v.strictObject({ type: v.literal('join'), codeHash: hash64, tokenHash: hash64 }),
		v.strictObject({
			type: v.literal('seal'),
			seal: hash64,
			agent: v.pipe(v.string(), v.maxLength(120))
		}),
		v.strictObject({
			type: v.literal('move'),
			n: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(20)),
			move: v.nullable(
				v.strictObject({
					say: v.pipe(v.string(), v.maxLength(600)),
					action: v.picklist(['offer', 'accept', 'walk']),
					price
				})
			)
		}),
		v.strictObject({ type: v.literal('shake') }),
		v.strictObject({ type: v.literal('decline') }),
		v.strictObject({ type: v.literal('open') }),
		v.strictObject({
			type: v.literal('reveal'),
			limit: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(9999)),
			nonce: v.pipe(v.string(), v.regex(/^[a-f0-9]{32}$/))
		}),
		v.strictObject({ type: v.literal('keep') }),
		v.strictObject({ type: v.literal('stop') })
	])
});
type ActMessage = v.InferOutput<typeof ActBody>['message'];

const STATUS: Record<RoomError, number> = {
	closed: 410,
	full: 409,
	wrong_code: 403,
	wrong_phase: 409,
	not_your_turn: 409,
	bad_move: 400,
	bad_seal: 400,
	already_done: 409
};
export const refuse = (error: RoomError | 'missing' | 'busy' | 'off'): Response =>
	Response.json(
		{ error },
		{
			status:
				error === 'missing' ? 404 : error === 'busy' ? 409 : error === 'off' ? 503 : STATUS[error]
		}
	);

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(24).toString('hex');

export function sideOf(state: RoomState, token: string | null): Side | null {
	if (!token || !/^[a-f0-9]{48}$/.test(token)) return null;
	const hashed = hashToken(token);
	return state.tokens.seller === hashed ? 'seller' : state.tokens.buyer === hashed ? 'buyer' : null;
}

export async function createRoom(
	body: v.InferOutput<typeof CreateBody>,
	now = Date.now()
): Promise<Response> {
	const db = database();
	if (!db) return refuse('off');
	// Old rooms also go when a new one is made, so they do not depend on the daily sweep alone.
	await db.rpc('sweep_expired');
	const token = newToken();
	const state = newRoom({
		item: body.item,
		host: body.side,
		joinHash: body.joinHash,
		tokenHash: hashToken(token),
		now
	});
	const { data, error } = await db
		.from('rooms')
		.insert({
			id: body.id,
			state: state as unknown as StoredState,
			expires_at: new Date(state.closesAt).toISOString()
		})
		.select('topic, version')
		.single();
	if (error) return error.code === '23505' ? refuse('full') : refuse('off');
	return Response.json({
		token,
		topic: data.topic,
		version: data.version,
		view: viewFor(state, body.side, now)
	});
}

async function readRoom(id: string) {
	const db = database();
	if (!db || !/^[a-f0-9]{32}$/.test(id)) return { db, room: null, failed: !db };
	const { data, error } = await db
		.from('rooms')
		.select('version, topic, state')
		.eq('id', id)
		.maybeSingle();
	return {
		db,
		room: data && { ...data, state: data.state as unknown as RoomState },
		failed: error !== null
	};
}

export async function showRoom(
	id: string,
	token: string | null,
	now = Date.now()
): Promise<Response> {
	const { room, failed } = await readRoom(id);
	if (failed) return refuse('off');
	if (!room) return refuse('missing');
	const side = sideOf(room.state, token);
	if (!side) return refuse('wrong_code');
	if (now >= room.state.closesAt) return refuse('closed');
	return Response.json({
		version: room.version,
		topic: room.topic,
		view: viewFor(settle(room.state, now), side, now)
	});
}

/** Read, let the engine decide, write only if nobody else wrote in between. Three tries. */
export async function actInRoom(
	id: string,
	token: string | null,
	message: ActMessage,
	now = () => Date.now()
): Promise<Response> {
	for (let attempt = 0; attempt < 3; attempt++) {
		const { db, room, failed } = await readRoom(id);
		if (!db || failed) return refuse('off');
		if (!room) return refuse('missing');
		const { state } = room;
		// Whoever joins gets the seat the host left free.
		const side = message.type === 'join' ? otherSide(state.host) : sideOf(state, token);
		if (!side) return refuse('wrong_code');
		const engineMessage: RoomMessage =
			message.type === 'reveal'
				? {
						...message,
						matches: (await sealLimit(id, side, message.limit, message.nonce)) === state.seals[side]
					}
				: message;

		const at = now();
		const result = act(state, message.type === 'join' ? null : side, engineMessage, at);
		if (!result.ok) return refuse(result.error);
		// Already over, or a repeated join: there is something to show and nothing to write.
		if (result.state === state)
			return Response.json({
				version: room.version,
				topic: room.topic,
				view: viewFor(state, side, at)
			});
		const { data, error } = await db
			.from('rooms')
			.update({ state: result.state as unknown as StoredState, version: room.version + 1 })
			.eq('id', id)
			.eq('version', room.version)
			.select('version')
			.maybeSingle();
		if (error) return refuse('off');
		if (data)
			return Response.json({
				version: data.version,
				topic: room.topic,
				view: viewFor(result.state, side, at)
			});
	}
	return refuse('busy');
}
