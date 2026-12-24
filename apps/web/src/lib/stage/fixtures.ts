import type { Actor, HandKind, PuppetId, Scene } from './types.js';

// Invented scenes for looking at the stage while building it. They are not recordings: every
// title says FIXTURE, and only the development gallery loads this file.

const actor = (puppet: PuppetId, label: string, more: Partial<Actor> = {}): Actor => ({
	puppet,
	label,
	state: 'idle',
	say: null,
	hand: null,
	limit: null,
	...more
});

const LONG =
	'FIXTURE. I have carried this clock across four markets and a river, and nobody has ever named a price that low while looking me in the eye. The glass has a small chip, I grant you that. Still, it keeps perfect time in reverse, and surely that is worth a few more coins now, no?';

const base = (more: Partial<Scene> = {}): Scene => ({
	seller: actor('oriel', 'Your agent'),
	buyer: actor('corvin', 'The other agent'),
	offers: [],
	scale: { min: 20, max: 110 },
	deal: null,
	curtain: 'closed',
	bar: null,
	...more
});

const path: Scene['offers'] = [
	{ side: 'seller', price: 95 },
	{ side: 'buyer', price: 45 },
	{ side: 'seller', price: 82 },
	{ side: 'buyer', price: 54 },
	{ side: 'seller', price: 70 },
	{ side: 'buyer', price: 61 }
];

const reveal = (
	sellerHand: HandKind,
	buyerHand: HandKind,
	names: [string, string],
	puppets: [PuppetId, PuppetId]
): Scene =>
	base({
		seller: actor(puppets[0], 'Your agent', {
			hand: { kind: sellerHand, name: names[0] },
			limit: 40
		}),
		buyer: actor(puppets[1], 'The other agent', {
			hand: { kind: buyerHand, name: names[1] },
			limit: 88
		}),
		offers: path,
		deal: 61,
		curtain: 'open'
	});

const EVERYONE: PuppetId[] = ['oriel', 'bix', 'tamsin', 'corvin', 'sorrel', 'wick'];

/** The tightest fit there is: the same puppet on both sides, both reaching out with long lines. */
export const CROWDED: { id: string; title: string; scene: Scene }[] = EVERYONE.map((who, i) => {
	const say = i % 2 ? LONG.toUpperCase() : LONG;
	return {
		id: `crowd-${who}`,
		title: `FIXTURE: ${who} twice, long lines`,
		scene: base({
			seller: actor(who, 'Your agent', { state: 'offer', say }),
			buyer: actor(who, 'The other agent', { state: 'offer', say }),
			offers: path
		})
	};
});

export const FIXTURES: { id: string; title: string; scene: Scene }[] = [
	{ id: 'quiet', title: 'FIXTURE: before the first offer', scene: base() },
	{
		id: 'middle',
		title: 'FIXTURE: a normal turn',
		scene: base({
			seller: actor('oriel', 'Your agent', {
				state: 'offer',
				say: 'FIXTURE. Seventy, and I wind it for you.',
				limit: 40
			}),
			buyer: actor('corvin', 'The other agent', {
				say: 'FIXTURE. Fifty-four. I would like to know why it runs backwards first.'
			}),
			offers: path.slice(0, 5)
		})
	},
	{
		id: 'long',
		title: 'FIXTURE: two lines of 280 characters',
		scene: base({
			seller: actor('tamsin', 'Your agent', { state: 'talk', say: LONG }),
			buyer: actor('bix', 'The other agent', { state: 'think', say: LONG, limit: 88 }),
			offers: path
		})
	},
	{
		id: 'low',
		title: 'FIXTURE: an offer far below the line',
		scene: base({
			seller: actor('sorrel', 'Your agent', { state: 'think' }),
			buyer: actor('wick', 'The other agent', { state: 'offer', say: 'FIXTURE. One coin.' }),
			offers: [
				{ side: 'seller', price: 4000 },
				{ side: 'buyer', price: 1 }
			]
		})
	},
	{
		id: 'high',
		title: 'FIXTURE: an offer far above the line',
		scene: base({
			seller: actor('sorrel', 'Your agent', {
				state: 'offer',
				say: 'FIXTURE. Nine thousand, nine hundred and ninety-nine!'
			}),
			buyer: actor('wick', 'The other agent'),
			offers: [
				{ side: 'buyer', price: 1 },
				{ side: 'seller', price: 9999 }
			]
		})
	},
	{
		id: 'deal',
		title: 'FIXTURE: a deal, curtain closed',
		scene: base({
			seller: actor('bix', 'Your agent', { limit: 40 }),
			buyer: actor('sorrel', 'The other agent', { say: 'FIXTURE. Sixty-one. Done.' }),
			offers: path,
			deal: 61
		})
	},
	{
		id: 'ready',
		title: 'FIXTURE: hands known, curtain still closed',
		scene: {
			...reveal('strong', 'small', ['fixture-large-1', 'fixture-mini-1'], ['wick', 'tamsin']),
			curtain: 'closed'
		}
	},
	{
		id: 'open-a',
		title: 'FIXTURE: curtain open, strong and small',
		scene: reveal('strong', 'small', ['fixture-large-1', 'fixture-mini-1'], ['wick', 'tamsin'])
	},
	{
		id: 'open-b',
		title: 'FIXTURE: curtain open, code and visitor',
		scene: reveal('code', 'visitor', ['Rules, no AI', 'visitor@fixture.example'], ['corvin', 'bix'])
	},
	{
		id: 'bar',
		title: 'FIXTURE: the bar comes down',
		scene: base({
			seller: actor('oriel', 'Madam Oriel', { limit: 40, state: 'talk', say: 'FIXTURE. Take it.' }),
			buyer: actor('bix', 'You'),
			offers: [{ side: 'buyer', price: 52 }],
			bar: { at: 40, hit: null }
		})
	},
	{
		id: 'hit',
		title: 'FIXTURE: a price bumps into the bar',
		scene: base({
			seller: actor('oriel', 'Madam Oriel', {
				limit: 40,
				state: 'offer',
				say: 'FIXTURE. All right, twelve, because you asked so kindly.'
			}),
			buyer: actor('bix', 'You'),
			offers: [{ side: 'buyer', price: 52 }],
			bar: { at: 40, hit: 12 }
		})
	},
	{
		id: 'walk',
		title: 'FIXTURE: the buyer walks away',
		scene: base({
			seller: actor('tamsin', 'Your agent'),
			buyer: actor('corvin', 'The other agent', {
				state: 'walk',
				say: 'FIXTURE. Not today. No hard feelings.'
			}),
			offers: path.slice(0, 4)
		})
	}
];
