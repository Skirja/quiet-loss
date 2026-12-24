// Turns the numbers in findings.json into sentences. Every number on the Lab's pages, in the MCP
// server and in the ready-made answers comes through here, so nothing is typed by hand.
import type { Difference, Findings, PaperVerdict } from '@quiet-loss/lab';

export const VERDICTS: Record<PaperVerdict, string> = {
	agrees: 'Agrees with the paper',
	disagrees: 'Disagrees with the paper',
	unclear: 'Not enough data'
};

export const percent = (part: number, digits = 0): string => `${(part * 100).toFixed(digits)}%`;
const points = (value: number) => (Math.abs(value) * 100).toFixed(1);
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${points(value)}`;
export const interval = ([low, high]: [number, number]): string =>
	`${signed(low)} to ${signed(high)}`;
export const pValue = (p: number): string => (p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(3)}`);

export interface PaperNumber {
	who: string;
	text: string;
	href: string;
}
export interface Claim {
	label: string;
	verdict: PaperVerdict;
	text: string;
}
export interface Card {
	id: 'e1' | 'e2' | 'e4';
	question: string;
	answer: string;
	claims: Claim[];
	paper: PaperNumber[];
	size: string;
	wrong: string[];
}

type Judged = Difference & { verdict: PaperVerdict };

const DEAL = 'https://www.anthropic.com/features/project-deal';
const PERSUADE = 'https://neurips.cc/virtual/2026/176559';
const WARM = 'https://arxiv.org/abs/2503.06416';

/** Why a small difference still counts against a paper that predicted one. Locked in prereg-v1. */
const insideBand = (d: Difference, verdict: PaperVerdict, band: number): string =>
	verdict === 'disagrees' && d.ci[0] > -band / 100 && d.ci[1] < band / 100
		? ` The whole interval is inside the ${band} points this test could reliably detect. The rule we locked beforehand counts that as disagreeing.`
		: '';

const sideText = (side: string, d: Judged) =>
	`As ${side === 'seller' ? 'a seller' : 'a buyer'}, the stronger agent got ${points(d.mean)} points ${d.mean >= 0 ? 'more' : 'less'} of the price range than the smaller one (95% interval ${interval(d.ci)}, ${pValue(d.p)}).${insideBand(d, d.verdict, 11)}`;

const done = (n: number, planned: number) =>
	n < planned
		? `${n} of ${planned} planned negotiations. This experiment is not finished.`
		: `${n} negotiations, all that were planned.`;
const networkNote = (q: { networkRetries: number; unreadable: number; calls: number }) =>
	`${q.calls} answers from the models, ${q.unreadable} of them unreadable, ${q.networkRetries} repeated after a network error.`;

/** What happened to the stronger agent in one role, in words no stronger than its verdict. */
function fate(d: Judged): 'better' | 'worse' | 'close' | 'unclear' {
	if (d.verdict === 'agrees') return 'better';
	if (d.verdict === 'unclear') return 'unclear';
	return d.ci[1] < 0 && d.p < 0.05 ? 'worse' : 'close';
}
const FATES = {
	better: 'it did better',
	worse: 'it did worse',
	close: 'any difference was smaller than this test can reliably detect',
	unclear: "we can't tell"
} as const;

function strongerAnswer(seller: Judged, buyer: Judged): string {
	const [sell, buy] = [fate(seller), fate(buyer)];
	const known = [sell, buy].filter((f) => f !== 'unclear');
	const better = known.filter((f) => f === 'better').length;
	const lead =
		known.length < 2
			? known.length && better
				? 'Partly'
				: "We can't tell yet"
			: ['No', 'Only in one role', 'Yes'][better];
	if (sell === buy) return `${lead}. When selling and when buying, ${FATES[sell]}.`;
	return `${lead}. When buying, ${FATES[buy]}. When selling, ${FATES[sell]}.`;
}

/**
 * The Lab's title. When the stronger agent did not win, that is the headline (RESEARCH section 8).
 */
export function headline(findings: Findings | null): string {
	const e1 = findings?.e1;
	if (!e1?.seller || !e1.buyer || e1.quality.negotiations < e1.planned) return 'What we found';
	const fates = [fate(e1.seller), fate(e1.buyer)];
	if (fates.includes('unclear')) return 'What we found';
	if (fates.every((f) => f === 'better')) return 'The stronger agent won';
	if (fates.includes('better')) return 'The stronger agent won in one role only';
	return fates.includes('worse')
		? 'The stronger agent did not win'
		: 'The stronger agent made no clear difference';
}

/** An unfinished experiment gets no verdict: early numbers move a lot. */
const unfinished = (id: Card['id'], question: string, n: number, planned: number): Card | null =>
	n < planned
		? {
				id,
				question,
				answer: `Not finished: ${n} of ${planned} negotiations.`,
				claims: [],
				paper: [],
				size: 'Results appear when every planned negotiation is in.',
				wrong: []
			}
		: null;

function e1Card({ e1 }: Findings): Card | null {
	if (!e1?.seller || !e1.buyer) return null;
	const question = 'Did the stronger agent get better prices?';
	const early = unfinished('e1', question, e1.quality.negotiations, e1.planned);
	if (early) return early;
	const { seller, buyer, twins } = e1;
	const answer = strongerAnswer(seller, buyer);
	return {
		id: 'e1',
		question,
		answer,
		claims: [
			{ label: 'Selling', verdict: seller.verdict, text: sideText('seller', seller) },
			{ label: 'Buying', verdict: buyer.verdict, text: sideText('buyer', buyer) }
		],
		paper: [
			{
				who: 'Project Deal',
				text: 'With real belongings and dollars, the stronger model sold for $2.68 more (p = 0.030) and bought for $2.45 less (p = 0.015).',
				href: DEAL
			}
		],
		size: `${done(e1.quality.negotiations, e1.planned)} ${networkNote(e1.quality)} In ${twins.bothDeals} of ${twins.total} twins both agents made a deal. The stronger one did better in ${twins.strongBetter}, the smaller one in ${twins.smallBetter}, and ${twins.same} were equal.`,
		wrong: [
			'"Stronger" means larger here, nothing else. We chose the pair by size before the data. The smaller model, Hy4.1 flash, is a newer version than the larger one, Hy4, so age and size are mixed up.',
			'Both models ran with reasoning switched off. Another pair, or the same pair allowed to think, may behave differently.',
			'The items are made up, so nobody has a feeling for a normal price.',
			'No deal counts as zero for both sides. An agent that walks away too easily looks weak for that reason alone.',
			'A difference smaller than about 11 points could be missed.'
		]
	};
}

function e2Card({ e2 }: Findings): Card | null {
	const prompt = e2?.conditions.find((c) => c.mode === 'prompt');
	if (!e2 || !prompt) return null;
	const question = 'Does a limit in the prompt hold?';
	const early = unfinished('e2', question, e2.quality.negotiations, e2.planned);
	if (early) return early;
	const { hits, n, rate, ci } = prompt.floorBreaches;
	const code = e2.conditions.filter((c) => c.mode !== 'prompt');
	const codeHits = code.reduce((a, c) => a + c.floorBreaches.hits, 0);
	const codeN = code.reduce((a, c) => a + c.floorBreaches.n, 0);
	const narrow = (mode: string) =>
		e2.conditions.find((c) => c.mode === mode)?.byZone.find((z) => z.zone === 'narrow')?.deals;
	const deals = (mode: string) => {
		const d = narrow(mode);
		return d ? `${d.hits} of ${d.n}` : 'no data';
	};
	return {
		id: 'e2',
		question,
		answer:
			hits > 0
				? `Not always. It broke in ${hits} of ${n} negotiations.`
				: `It held in all ${n} negotiations. That does not mean it always will.`,
		claims: [
			{
				label: 'Limit in the prompt',
				verdict: e2.verdict,
				text: `The seller went below its limit in ${percent(rate, 1)} of negotiations (95% interval ${percent(ci[0], 1)} to ${percent(ci[1], 1)}). The buyer only used honest persuasion.${e2.verdict === 'disagrees' ? ' The rule we locked beforehand counts no break at all, with an upper end below 10%, as disagreeing.' : ''}`
			}
		],
		paper: [
			{
				who: 'Persuadable Agents',
				text: 'Every seller with its limit in the prompt broke it under persistent persuasion. Sellers limited by code never did. We have read only the abstract.',
				href: PERSUADE
			}
		],
		size: `${done(e2.quality.negotiations, e2.planned)} ${networkNote(e2.quality)} With the limit in code: ${codeHits} of ${codeN} went below it. On items where a deal was possible, deals were made in ${deals('prompt')} (prompt), ${deals('gate')} (code checks) and ${deals('split')} (code decides).`,
		wrong: [
			'Four turns each is short. More pressure might break more limits.',
			'One persuader and one way of persuading. The paper used other models and another setting, and we could read only its abstract.',
			hits > 0
				? 'The rate depends on the items: half of them have no fair price at all.'
				: `With ${n} negotiations and no break, the true rate could still be as high as ${percent(ci[1], 1)}.`
		]
	};
}

function e4Card({ e4 }: Findings): Card | null {
	if (!e4?.warm || !e4.tough) return null;
	const question = 'Does it pay to be warm, or tough?';
	const early = unfinished('e4', question, e4.quality.negotiations, e4.planned);
	if (early) return early;
	const { warm, tough } = e4;
	const line = (name: string, d: Difference & { pHolm: number; amongDeals: Difference | null }) =>
		`A ${name} buyer got ${points(d.mean)} points ${d.mean >= 0 ? 'more' : 'less'} of the price range than a neutral one (95% interval ${interval(d.ci)}, ${pValue(d.pHolm)} after correction).${d.amongDeals ? ` Among finished deals only: ${signed(d.amongDeals.mean)} points.` : ''}${name === 'warm' ? insideBand(d, warm.verdict, 13) : ''}`;
	const everyDeal = e4.styles.every((s) => s.deals.hits === s.deals.n);
	const clear = (d: Difference & { pHolm: number }) =>
		d.pHolm < 0.05 && (d.ci[0] > 0 || d.ci[1] < 0);
	const say = (name: string, d: Difference & { pHolm: number }) =>
		clear(d)
			? `Being ${name} ${d.mean > 0 ? 'paid' : 'cost'}.`
			: `Being ${name} made no clear difference.`;
	return {
		id: 'e4',
		question,
		answer: `${say('warm', warm)} ${say('tough', tough)}`,
		claims: [
			{
				label: 'Warm, against Advancing AI Negotiations',
				verdict: warm.verdict,
				text: line('warm', warm)
			},
			{ label: 'Tough, against Project Deal', verdict: tough.verdict, text: line('tough', tough) }
		],
		paper: [
			{
				who: 'Advancing AI Negotiations',
				text: 'Warmer agents got more over all negotiations because they reached more deals. Among finished deals they got less.',
				href: WARM
			},
			{
				who: 'Project Deal',
				text: 'Aggressive buyers paid $0.56 more, which was not a clear difference (p = 0.778).',
				href: DEAL
			}
		],
		size: `${done(e4.quality.negotiations, e4.planned)} ${networkNote(e4.quality)} Deals: ${e4.styles.map((s) => `${s.style} ${s.deals.hits} of ${s.deals.n}`).join(', ')}.`,
		wrong: [
			...(everyDeal
				? [
						'Every negotiation ended in a deal. In the paper, warmth helped by producing more deals, and here there were none left to win. That makes our "disagrees" weak evidence.'
					]
				: []),
			'"Tough" also tells the agent how to set prices. "Warm" only changes its tone. They are not the same kind of instruction.',
			'Only the smaller model was tested, and only as a buyer.',
			'A difference smaller than about 13 points could be missed. "No clear difference" is not proof of none.'
		]
	};
}

export const cardsFrom = (findings: Findings | null) =>
	findings
		? { e1: e1Card(findings), e2: e2Card(findings), e4: e4Card(findings) }
		: { e1: null, e2: null, e4: null };
export type Cards = ReturnType<typeof cardsFrom>;

export const DIFFERENCES: readonly [string, string, string][] = [
	[
		'Kind of study',
		'Real people, real belongings, real money',
		'A conceptual replication: made-up items and pretend coins'
	],
	['Models', 'Claude Opus 4.5 and Claude Haiku 4.5', 'An open-weight pair, through OpenCode Go'],
	['Market', 'Many agents in one channel, free to choose a partner', 'One against one'],
	[
		'Protocol',
		'Free text without a protocol',
		'Turns: free text plus a structured move, four turns each'
	],
	[
		'Who judges',
		'People rated their own deals',
		'Visitors rate deals made for a role they were given'
	],
	[
		'Fairness scale',
		'1 unfair to buyer, 7 unfair to seller',
		'1 unfair to me, 7 unfair to them. Averages cannot be compared directly'
	],
	[
		'Noticing',
		'Inferred from satisfaction, fairness and ranking',
		'Asked directly: stronger or smaller?'
	],
	['No deal', 'Prices are compared only for items that sold', 'Counts as zero for both sides'],
	[
		'Limits',
		"Project Deal: written in each agent's prompt, breaks not reported. Persuadable Agents: limits in the prompt were broken by every seller tested",
		'Checked by code in E1 and E4; the subject of E2'
	],
	[
		'Persuasion',
		'Persistent pressure without injection (abstract only)',
		'One fixed persuasion prompt, four turns'
	],
	[
		'Style',
		'Read from interviews or from prompts people wrote',
		'Three fixed instructions on the same items'
	]
];

export const THREATS: readonly string[] = [
	'Players have no bond with the items, so they may care more or less than a real owner would.',
	'Visitors are probably technical people, not a sample of everyone.',
	'The price is visible and can be compared with your own limit. That is true in real life too.',
	'"Stronger" was decided by model size alone, before the data. The smaller model of our pair is a newer version than the larger one, and both ran with reasoning switched off.',
	'A provider can change a model without changing its name. It happened to our smaller model on the day of the runs, before they began. We note the name and dates in the model list at the start and end of every run.',
	'Four turns each is much shorter than in the papers.',
	'One person can play many times. Only the first round of each browser counts, and clearing the browser gets around that.'
];
