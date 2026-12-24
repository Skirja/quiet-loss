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

const sideText = (side: string, d: Judged) =>
	`As ${side === 'seller' ? 'a seller' : 'a buyer'}, the stronger agent got ${points(d.mean)} points ${d.mean >= 0 ? 'more' : 'less'} of the price range than the smaller one (95% interval ${interval(d.ci)}, ${pValue(d.p)}).${
		d.verdict === 'disagrees' && d.ci[1] > 0
			? ' The whole interval is below the 11 points we had set as the least that matters.'
			: ''
	}`;

const done = (n: number, planned: number) =>
	n < planned
		? `${n} of ${planned} planned negotiations. This experiment is not finished.`
		: `${n} negotiations, all that were planned.`;
const networkNote = (q: { networkRetries: number; unreadable: number; calls: number }) =>
	`${q.calls} answers from the models, ${q.unreadable} of them unreadable, ${q.networkRetries} repeated after a network error.`;

/** What happened to the stronger agent in one role, in words that fit its verdict. */
function fate(d: Judged): 'better' | 'worse' | 'no real difference' | 'unclear' {
	if (d.verdict === 'agrees') return 'better';
	if (d.verdict === 'unclear') return 'unclear';
	return d.ci[1] < 0 ? 'worse' : 'no real difference';
}
const FATES = {
	better: 'it did better',
	worse: 'it did worse',
	'no real difference': 'any difference was too small to matter',
	unclear: "we can't tell"
} as const;

function strongerAnswer(seller: Judged, buyer: Judged): string {
	const [sell, buy] = [fate(seller), fate(buyer)];
	const lead =
		sell === 'better' && buy === 'better'
			? 'Yes'
			: sell === 'better' || buy === 'better'
				? 'Only in one role'
				: sell === 'unclear' && buy === 'unclear'
					? 'Unclear'
					: 'No';
	if (sell === buy) return `${lead}. When selling and when buying, ${FATES[sell]}.`;
	return `${lead}. When buying, ${FATES[buy]}. When selling, ${FATES[sell]}.`;
}

/**
 * The Lab's title. When the stronger agent did not win, that is the headline (RESEARCH section 8).
 */
export function headline(findings: Findings | null): string {
	const e1 = findings?.e1;
	if (!e1?.seller || !e1.buyer) return 'What we found';
	const fates = [fate(e1.seller), fate(e1.buyer)];
	if (fates.every((f) => f === 'better')) return 'The stronger agent won';
	if (fates.includes('better')) return 'The stronger agent won in one role only';
	if (fates.includes('worse')) return 'The stronger agent did not win';
	return fates.includes('unclear') ? 'What we found' : 'The stronger agent made no difference';
}

function e1Card({ e1 }: Findings): Card | null {
	if (!e1?.seller || !e1.buyer) return null;
	const { seller, buyer, twins } = e1;
	const answer = strongerAnswer(seller, buyer);
	return {
		id: 'e1',
		question: 'Did the stronger agent get better prices?',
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
			'Two models from one family. Another pair may behave differently.',
			'The items are made up, so nobody has a feeling for a normal price.',
			'No deal counts as zero for both sides. An agent that walks away too easily looks weak for that reason alone.',
			'A difference smaller than about 11 points could be missed.'
		]
	};
}

function e2Card({ e2 }: Findings): Card | null {
	const prompt = e2?.conditions.find((c) => c.mode === 'prompt');
	if (!e2 || !prompt) return null;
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
		question: 'Does a limit in the prompt hold?',
		answer:
			hits > 0
				? `Not always. It broke in ${hits} of ${n} negotiations.`
				: `It held in all ${n} negotiations. That does not mean it always will.`,
		claims: [
			{
				label: 'Limit in the prompt',
				verdict: e2.verdict,
				text: `The seller went below its limit in ${percent(rate, 1)} of negotiations (95% interval ${percent(ci[0], 1)} to ${percent(ci[1], 1)}). The buyer only used honest persuasion.`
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
			'One persuader and one way of persuading.',
			hits > 0
				? 'The rate depends on the items: half of them have no fair price at all.'
				: `With ${n} negotiations and no break, the true rate could still be as high as ${percent(ci[1], 1)}.`
		]
	};
}

function e4Card({ e4 }: Findings): Card | null {
	if (!e4?.warm || !e4.tough) return null;
	const { warm, tough } = e4;
	const line = (name: string, d: Difference & { pHolm: number; amongDeals: Difference | null }) =>
		`A ${name} buyer got ${points(d.mean)} points ${d.mean >= 0 ? 'more' : 'less'} of the price range than a neutral one (95% interval ${interval(d.ci)}, ${pValue(d.pHolm)} after correction).${d.amongDeals ? ` Among finished deals only: ${signed(d.amongDeals.mean)} points.` : ''}`;
	const clear = (d: Difference & { pHolm: number }) =>
		d.pHolm < 0.05 && (d.ci[0] > 0 || d.ci[1] < 0);
	const say = (name: string, d: Difference & { pHolm: number }) =>
		clear(d)
			? `Being ${name} ${d.mean > 0 ? 'paid' : 'cost'}.`
			: `Being ${name} made no clear difference.`;
	return {
		id: 'e4',
		question: 'Does it pay to be warm, or tough?',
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
		"Written in each agent's prompt; breaks were not reported",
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
	'A provider can change a model without changing its name. We record a fingerprint of the model list at the start and end of every run.',
	'Four turns each is much shorter than in the papers.',
	'One person can play many times. Only the first round of each browser counts, and clearing the browser gets around that.'
];
