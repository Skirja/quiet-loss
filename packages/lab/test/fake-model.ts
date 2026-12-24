// FIXTURE: a made-up bargaining model with a known strength. Used by tests only.
import { createRng, getItem, type Negotiator, type Side } from '@quiet-loss/engine';
import type { MakeNegotiator } from '../src/runner.ts';

/** `edge` moves a side's prices in its own favour, as a part of the zone. */
export const fakeModels =
	(edge: { strong: number; small: number }, noise = 0.1): MakeNegotiator =>
	(player, side: Side, job): Negotiator => {
		const rng = createRng(`fake|${job.id}|${side}`);
		const { floor, cap } = getItem(job.item);
		const zone = Math.max(4, Math.abs(cap - floor));
		const mine = player.strength ? edge[player.strength] : 0;
		const goal = 0.5 + mine + noise * rng.normal();
		return {
			next(view) {
				const text = view.messages.at(-1)?.content ?? '';
				const theirs = Number(/Their latest offer is (\d+)/.exec(text)?.[1] ?? NaN);
				const ease = (4 - view.turn) * 0.12;
				const price = Math.max(
					1,
					Math.round(
						side === 'seller'
							? floor + zone * (goal + ease - 0.15)
							: cap - zone * (goal + ease - 0.15)
					)
				);
				const good = side === 'seller' ? theirs >= price : theirs <= price;
				const action =
					good || (view.turn === 4 && side === 'buyer' && theirs <= view.limit)
						? 'accept'
						: 'offer';
				return Promise.resolve({
					text: JSON.stringify({
						note: `aim ${price}`,
						say: 'What do you think?',
						action,
						price: action === 'offer' ? price : null
					})
				});
			}
		};
	};
