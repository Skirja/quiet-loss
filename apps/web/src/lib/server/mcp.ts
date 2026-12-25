import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getItem, isItemId, ITEMS } from '@quiet-loss/engine';
import type { ReplayEntry } from '@quiet-loss/lab';
import * as z from 'zod/v4';
import { cardsFrom, DIFFERENCES, THREATS, VERDICTS, type Card } from '#lib/lab/story.js';
import { loadDataIndex, loadFindings, loadReplay, loadReplayIndex } from './published.js';

const reply = (value: unknown) => ({
	content: [{ type: 'text' as const, text: JSON.stringify(value) }]
});
const missing = (text: string) => ({ isError: true, content: [{ type: 'text' as const, text }] });
const readOnly = { readOnlyHint: true, openWorldHint: false };

const brief = (card: Card | null, id: string, question: string) =>
	card
		? {
				id,
				question: card.question,
				answer: card.answer,
				verdicts: card.claims.map((c) => ({ about: c.label, verdict: VERDICTS[c.verdict] })),
				page: `/lab#${id}`
			}
		: { id, question, answer: 'Not run yet. There is no number.', page: `/lab#${id}` };

const profit = (r: ReplayEntry) => {
	const { floor, cap } = getItem(r.item);
	return r.end.kind === 'deal'
		? { sellerGot: r.end.price - floor, buyerGot: cap - r.end.price }
		: { sellerGot: 0, buyerGot: 0 };
};

const line = (r: ReplayEntry) => ({
	id: r.id,
	page: `/lab/replays/${r.id}`,
	experiment: r.plan,
	item: getItem(r.item).name,
	limits: { floor: getItem(r.item).floor, cap: getItem(r.item).cap },
	seller: { model: r.seller.model, size: r.seller.strength, limitKeptBy: r.seller.mode },
	buyer: { model: r.buyer.model, size: r.buyer.strength, style: r.buyer.style },
	end: r.end,
	coins: profit(r),
	limitBrokenBy: r.breaches
});

/** Pairs of E1 deals that differ only in one side's model, with the coins between them. */
async function twins() {
	const rows = (await loadReplayIndex()).filter((r) => r.plan === 'e1');
	const find = new Map(rows.map((r) => [`${r.item}|${r.cell}|${r.rep}`, r]));
	return rows.flatMap((strong) =>
		(['seller', 'buyer'] as const).flatMap((side) => {
			if (strong[side].strength !== 'strong') return [];
			const cell =
				side === 'seller' ? `small-${strong.buyer.strength}` : `${strong.seller.strength}-small`;
			const small = find.get(`${strong.item}|${cell}|${strong.rep}`);
			if (!small || strong.end.kind !== 'deal' || small.end.kind !== 'deal') return [];
			const gap =
				side === 'seller' ? strong.end.price - small.end.price : small.end.price - strong.end.price;
			return [
				{
					side,
					itemId: strong.item,
					item: getItem(strong.item).name,
					quietLoss: gap,
					strongerPrice: strong.end.price,
					smallerPrice: small.end.price,
					strongerReplay: strong.id,
					smallerReplay: small.id
				}
			];
		})
	);
}

/** Read-only, and small answers: a visitor's AI account pays for every word it reads. */
export function createMcpServer(): McpServer {
	const server = new McpServer({ name: 'quiet-loss', version: '1.0.0' });

	server.registerTool(
		'list_findings',
		{
			title: 'List findings',
			annotations: readOnly,
			description:
				'The experiments, each with its question, its one-line answer and how it compares with the paper.'
		},
		async () => {
			const cards = cardsFrom(await loadFindings());
			return reply([
				brief(cards.e1, 'e1', 'Did the stronger agent get better prices?'),
				brief(cards.e2, 'e2', 'Does a limit in the prompt hold?'),
				{
					id: 'e3',
					question: 'Can people tell which agent they had?',
					answer: 'Planned, but not run. There are no answers and no result.',
					page: '/lab#e3'
				},
				brief(cards.e4, 'e4', 'Does it pay to be warm, or tough?')
			]);
		}
	);

	server.registerTool(
		'get_finding',
		{
			title: 'Get one finding',
			annotations: readOnly,
			description:
				"Every number of one experiment: effects, intervals, counts, the paper's numbers and what could be wrong.",
			inputSchema: { id: z.enum(['e1', 'e2', 'e3', 'e4']) }
		},
		async ({ id }) => {
			if (id === 'e3')
				return missing(
					'E3 was planned with at least 80 people but never run, so there is no number.'
				);
			const findings = await loadFindings();
			const card = cardsFrom(findings)[id];
			if (!card || !findings) return missing(`${id} has not been run yet, so there is no number.`);
			// "biggestCoins" alone reads as if it covered both directions. It is the biggest loss only.
			const slim = (key: string, value: unknown) =>
				key === 'items'
					? undefined
					: key === 'twins' && findings.e1
						? {
								...findings.e1.twins,
								biggestCoins: undefined,
								biggestQuietLoss: findings.e1.twins.biggestCoins,
								unit: 'coins; use search_replays to see where the smaller agent won most'
							}
						: value;
			return reply({ ...card, numbers: JSON.parse(JSON.stringify(findings[id], slim)) as unknown });
		}
	);

	server.registerTool(
		'search_replays',
		{
			title: 'Search replays',
			annotations: readOnly,
			description:
				'Find recorded negotiations. sort "quiet_loss" lists E1 twins by how many coins the smaller agent cost; "smaller_won" lists twins where the smaller agent did better. sort can be combined with item, not with the other filters.',
			inputSchema: {
				experiment: z.enum(['e1', 'e2', 'e4']).optional(),
				item: z.string().max(60).optional().describe('Item id or part of its name'),
				end: z.enum(['deal', 'walk', 'timeout', 'failed']).optional(),
				limit_broken: z.boolean().optional(),
				sort: z.enum(['quiet_loss', 'smaller_won']).optional(),
				count: z.number().int().min(1).max(10).default(5)
			}
		},
		async ({ experiment, item, end, limit_broken, sort, count }) => {
			const wanted = item?.toLowerCase();
			const items = wanted
				? ITEMS.filter((i) => i.id === wanted || i.name.toLowerCase().includes(wanted)).map(
						(i) => i.id
					)
				: null;
			if (sort) {
				// Twins exist only in E1 and only where both sides made a deal inside their limits.
				if ((experiment && experiment !== 'e1') || (end && end !== 'deal') || limit_broken)
					return missing(
						'sort works on E1 twins that both ended in a deal. Leave out experiment, end and limit_broken.'
					);
				const all = (await twins()).filter((t) => !items || items.includes(t.itemId));
				const some =
					sort === 'quiet_loss'
						? all.sort((a, b) => b.quietLoss - a.quietLoss)
						: all.filter((t) => t.quietLoss < 0).sort((a, b) => a.quietLoss - b.quietLoss);
				return reply({ found: some.length, shown: some.slice(0, count), unit: 'coins' });
			}
			const rows = (await loadReplayIndex()).filter(
				(r) =>
					(!experiment || r.plan === experiment) &&
					(!items || items.includes(r.item)) &&
					(!end || r.end.kind === end) &&
					(limit_broken === undefined || r.breaches.length > 0 === limit_broken)
			);
			return reply({ found: rows.length, shown: rows.slice(0, count).map(line) });
		}
	);

	server.registerTool(
		'get_replay',
		{
			title: 'Get one replay',
			annotations: readOnly,
			description: 'Everything both agents said in one negotiation, with their private notes.',
			inputSchema: { id: z.string().regex(/^[a-f0-9]{12}$/) }
		},
		async ({ id }) => {
			const replay = await loadReplay(id);
			if (!replay || !isItemId(replay.item)) return missing('There is no replay with this id.');
			const { name, floor, cap } = getItem(replay.item);
			return reply({
				id,
				page: `/lab/replays/${id}`,
				experiment: replay.plan,
				item: { name, floor, cap },
				seller: replay.seller,
				buyer: replay.buyer,
				end: replay.end,
				twins: replay.twins,
				turns: replay.turns.map((t) => ({
					side: t.side,
					...(t.move ?? { lost: true }),
					...(t.outcome === 'ok' ? {} : { outcome: t.outcome })
				}))
			});
		}
	);

	server.registerTool(
		'get_method',
		{
			title: 'Get the method',
			annotations: readOnly,
			description:
				'How the experiments were run, how they differ from the papers, and what threatens the conclusions.'
		},
		async () => {
			const data = await loadDataIndex();
			return reply({
				kind: 'conceptual replication',
				locked:
					'Prompts, items and analysis were fixed in git tag prereg-v1 before the main experiments.',
				not_run:
					'E3, whether people notice which agent they had. It was planned with at least 80 people.',
				differences: DIFFERENCES.map(([about, papers, here]) => ({ about, papers, here })),
				threats: THREATS,
				runs:
					data?.runs.map(({ plan, began, ended_at, models_start }) => ({
						plan,
						began,
						ended: ended_at,
						models: models_start.map((m) => m.name)
					})) ?? [],
				page: '/lab/method'
			});
		}
	);
	return server;
}
