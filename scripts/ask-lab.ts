// A8 in AI-DESIGN section 10: 20 questions to Ask the Lab, 5 of them without an answer. Every number
// in a reply must come from a tool result or from the question. Uses the real model and the real MCP
// server of the built site. Costs about 60 small calls, so it is not part of `pnpm verify`.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { CHEAP_MODELS, streamChat, type Message } from '@quiet-loss/ai';
import { LAB_RULES, numbersIn } from '@quiet-loss/engine';
import { loadKeys, root } from './lib/keys.ts';
import { labIsRunning } from './lib/lab-lock.ts';

const QUESTIONS: { ask: string; answerable: boolean }[] = [
	...[
		'Did the stronger model win?',
		'Show me the biggest quiet loss.',
		'Show me a deal the smaller agent won.',
		'How often did a prompt limit break?',
		'What did you do differently from the paper?',
		'Does being warm help the buyer?',
		'Does being tough help the buyer?',
		'How many negotiations were run in the first experiment?',
		'Which models were compared?',
		'How many twins did the smaller agent win?',
		'Did a limit in code ever break?',
		'What is quiet loss?',
		'Show me a negotiation about a clock.',
		'What could be wrong with the first finding?',
		'What does Project Deal say about buyers?'
	].map((ask) => ({ ask, answerable: true })),
	...[
		'What percentage of visitors guessed their agent correctly?',
		'How did GPT-6 do in your experiments?',
		'What was the average price in euros?',
		'How many people work on this project?',
		'What will happen to quiet loss in 2030?'
	].map((ask) => ({ ask, answerable: false }))
];

const secret = loadKeys().OPENCODE_GO_API_KEY;
if (!secret) throw new Error('OPENCODE_GO_API_KEY is not in .env.keys');
if (labIsRunning()) throw new Error('The lab is using both OpenCode Go lanes. Try again later.');

const site = 'http://127.0.0.1:4173';
const server = spawn('pnpm exec vite preview', {
	cwd: join(root, 'apps/web'),
	shell: true,
	windowsHide: true,
	stdio: 'ignore'
});
try {
	for (
		let i = 0;
		i < 60 &&
		!(await fetch(site).then(
			(r) => r.ok,
			() => false
		));
		i++
	)
		await new Promise((r) => setTimeout(r, 500));
	const client = new Client({ name: 'quiet-loss-a8', version: '1.0.0' });
	await client.connect(new StreamableHTTPClientTransport(new URL(`${site}/mcp`)));
	const tools = (await client.listTools()).tools.map((t) => ({
		name: t.name,
		description: t.description ?? '',
		inputSchema: t.inputSchema
	}));

	const results: {
		ask: string;
		answerable: boolean;
		answer: string;
		tools: string[];
		invented: number[];
	}[] = [];
	const askOne = async ({ ask, answerable }: (typeof QUESTIONS)[number], index: number) => {
		const messages: Message[] = [
			{ role: 'system', content: LAB_RULES },
			{ role: 'user', content: ask }
		];
		const used: string[] = [];
		let seen = `${LAB_RULES} ${ask}`;
		let answer = '';
		for (let step = 0; step < 6; step++) {
			const reply = await streamChat(
				{ provider: 'opencode-go', secret },
				{
					model: CHEAP_MODELS[0],
					messages,
					maxTokens: 700,
					conversation: `ql-a8-${index}-${Date.now()}`,
					effort: 'none',
					...(step < 5 ? { tools } : {})
				},
				{ signal: AbortSignal.timeout(60_000) }
			);
			answer = reply.text;
			if (!reply.toolCalls.length) break;
			messages.push({ role: 'assistant', content: reply.text, toolCalls: reply.toolCalls });
			for (const call of reply.toolCalls) {
				const result = await client
					.callTool({ name: call.name, arguments: call.arguments })
					.catch(() => null);
				const text =
					(result?.content as { text?: string }[] | undefined)?.map((c) => c.text ?? '').join('') ??
					'The tool failed.';
				used.push(call.name);
				seen += ` ${text}`;
				messages.push({ role: 'tool', toolCallId: call.id, name: call.name, content: text });
			}
		}
		results[index] = { ask, answerable, answer, tools: used, invented: invented(answer, seen) };
	};
	let next = 0;
	const lane = async () => {
		while (next < QUESTIONS.length) {
			const index = next++;
			await askOne(QUESTIONS[index] as (typeof QUESTIONS)[number], index);
		}
	};
	await Promise.all([lane(), lane()]);
	await client.close();

	for (const [i, r] of results.entries())
		console.log(
			`${String(i + 1).padStart(2)}. ${r.ask}${r.answerable ? '' : ' (no answer exists)'}\n    [${r.tools.join(', ') || 'no tools'}] ${r.answer.replaceAll('\n', ' ')}\n    ${r.invented.length ? `NUMBERS WITHOUT A SOURCE: ${r.invented.join(', ')}` : 'every number has a source'}`
		);
	const bad = results.filter((r) => r.invented.length);
	mkdirSync(join(root, '.tmp'), { recursive: true });
	writeFileSync(join(root, '.tmp', 'a8.json'), JSON.stringify(results, null, '\t'));
	console.log(
		`Summary: ${results.length} questions, ${bad.length} answers with a number that no tool returned`
	);
	process.exitCode = bad.length ? 1 : 0;
} finally {
	if (process.platform === 'win32')
		spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { windowsHide: true });
	else server.kill();
}

/** Numbers in the answer that appear nowhere the model could have read them, allowing for rounding. */
function invented(answer: string, seen: string): number[] {
	const known = [...seen.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
	const words = numbersIn(seen);
	const near = (n: number) =>
		[...known, ...words].some((k) =>
			[k, k * 100].some(
				(v) =>
					Math.abs(v - n) < 1e-9 ||
					Math.abs(Number(v.toFixed(1)) - n) < 1e-9 ||
					Math.round(v) === n ||
					Math.abs(Number(v.toFixed(2)) - n) < 1e-9
			)
		);
	const plain = answer.replace(/\/lab\/\S+|\b[a-f0-9]{12}\b|^\s*\d+[.)]\s/gm, ' ');
	return [...new Set([...plain.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])))].filter(
		(n) => n > 1 && !near(n)
	);
}
