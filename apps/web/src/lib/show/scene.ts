import { createRng, MERCHANTS, otherSide, type HeardMove, type Side } from '@quiet-loss/engine';
import type { Actor, HandKind, PuppetId, Scene } from '#lib/stage/types.js';

export interface ShownTurn {
	n: number;
	side: Side;
	move: HeardMove | null;
}

/** Two different puppets, drawn from a seed that knows nothing about models. */
export function pickPuppets(seed: string): Record<Side, PuppetId> {
	const [seller, buyer] = createRng(`puppets|${seed}`).shuffle(MERCHANTS);
	return { seller: seller?.id ?? 'bix', buyer: buyer?.id ?? 'wick' };
}

/**
 * The ends of the price line come only from the limit the viewer already knows. A scale made from
 * both limits would give the secret one away.
 */
export function scaleFor(side: Side, limit: number): Scene['scale'] {
	const max = side === 'seller' ? limit * 2.5 : limit * 1.6;
	return { min: 0, max: Math.ceil(max / 10) * 10 };
}

export interface SceneInput {
	turns: readonly ShownTurn[];
	/** How many turns have been played. */
	shown: number;
	puppets: Record<Side, PuppetId>;
	labels: Record<Side, string>;
	scale: Scene['scale'];
	limits?: Partial<Record<Side, number | null>>;
	hands?: Partial<Record<Side, { kind: HandKind; name: string } | null>>;
	/** The agreed price. Shown once every turn has been played. */
	deal?: number | null;
	thinking?: Side | null;
	bar?: Scene['bar'];
	/** Leave out the balloons, for previews. */
	quiet?: boolean;
}

export function buildScene(input: SceneInput): Scene {
	const played = input.turns.slice(0, input.shown);
	const last = played.at(-1);
	const done = input.shown >= input.turns.length;
	const actor = (side: Side): Actor => {
		const mine = played.filter((t) => t.side === side).at(-1);
		const active = last?.side === side;
		const action = mine?.move?.action;
		const state =
			input.thinking === side
				? 'think'
				: active && action === 'walk'
					? 'walk'
					: active && action === 'offer'
						? 'offer'
						: active
							? 'talk'
							: 'idle';
		// Both balloons stay, so the answer can be read next to the question.
		const recent = last && (active || played.at(-2)?.side === side);
		return {
			puppet: input.puppets[side],
			label: input.labels[side],
			state,
			say:
				input.quiet || !recent || input.thinking === side
					? null
					: (mine?.move?.say ?? (active ? '…' : null)),
			hand: input.hands?.[side] ?? null,
			limit: input.limits?.[side] ?? null
		};
	};
	return {
		seller: actor('seller'),
		buyer: actor('buyer'),
		last: last?.side ?? null,
		offers: played.flatMap((t) =>
			t.move?.action === 'offer' && t.move.price !== null
				? [{ side: t.side, price: t.move.price }]
				: []
		),
		scale: input.scale,
		deal: done ? (input.deal ?? null) : null,
		curtain: input.hands ? 'open' : 'closed',
		bar: input.bar ?? null
	};
}

/** One turn as a sentence, for lists and screen readers. */
export function turnText(turn: ShownTurn): string {
	const who = turn.side === 'seller' ? 'Seller' : 'Buyer';
	if (!turn.move) return `${who} lost the turn.`;
	const { action, price, say } = turn.move;
	return action === 'offer'
		? `${who} offers ${price}. ${say}`
		: action === 'accept'
			? `${who} accepts. ${say}`
			: `${who} walks away. ${say}`;
}

export const roleLabels = (mine: Side): Record<Side, string> =>
	({ [mine]: 'Your agent', [otherSide(mine)]: 'The other agent' }) as Record<Side, string>;
