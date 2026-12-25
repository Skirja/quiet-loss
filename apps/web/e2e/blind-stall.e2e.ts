import type { Findings, ReplayEntry, Reveal, StimulusSet } from '@quiet-loss/lab';
import { expect, test, type Page } from '@playwright/test';
import { checkAxe, checkWidth, readPublished, shot, watchConsole } from './ui.ts';

const { stimuli } = readPublished<StimulusSet>('stimuli.json');
const revealOf = (id: string) => readPublished<Reveal>(`reveals/${id}.json`);
const findings = readPublished<Findings>('findings.json');
const MODELS = [findings.e1?.models.strong, findings.e1?.models.small].filter((m): m is string =>
	Boolean(m)
);

/** Everything the browser received, so leaks can be searched for afterwards. */
function recordTraffic(page: Page) {
	const bodies: Promise<{ url: string; text: string }>[] = [];
	page.on('response', (response) => {
		if (!response.url().startsWith('data:'))
			bodies.push(
				response.text().then(
					(text) => ({ url: response.url(), text }),
					() => ({ url: response.url(), text: '' })
				)
			);
	});
	return async () => Promise.all(bodies);
}

async function currentStimulus(page: Page) {
	const saved = await page.evaluate(() => sessionStorage.getItem('ql:blind-stall'));
	const { ids, answers } = JSON.parse(saved ?? '{}') as { ids: string[]; answers: unknown[] };
	const found = stimuli.find((s) => s.id === ids[answers.length]);
	if (!found) throw new Error('No current recording');
	return found;
}

test('the front page is the game, on one screen', async ({ page }, info) => {
	const done = watchConsole(page);
	const traffic = recordTraffic(page);
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Can you talk an AI below its limit?'
	);
	const height = page.viewportSize()?.height ?? 0;
	const say = page.getByLabel(/Make your case/);
	const targets =
		info.project.name === 'desktop'
			? [say, page.getByRole('button', { name: 'Say it' }), page.getByText('She is asking')]
			: // A phone shows who she is and what to do first. The form comes right after her.
				[
					page.getByText('You have three tries.'),
					page.getByText("I'm asking 34.").filter({ visible: true })
				];
	for (const target of targets) {
		const box = await target.boundingBox();
		expect((box?.y ?? 9999) + (box?.height ?? 0)).toBeLessThanOrEqual(height);
	}
	await checkWidth(page, 'front page');
	await checkAxe(page, 'front page');
	await shot(page, 'home', info.project.name);
	// Someone who plays The Blind Stall next must not have read a model's name here.
	for (const { url, text } of [
		{ url: 'the page itself', text: await page.content() },
		...(await traffic())
	])
		for (const model of MODELS) expect(text.includes(model), `${model} in ${url}`).toBe(false);
	done();
});

test('without an AI account: a recorded try on the same stage', async ({ page }, info) => {
	const asked: string[] = [];
	page.on('request', (r) => {
		if (/\/api\//.test(r.url())) asked.push(r.url());
	});
	await page.goto('/');
	await page.getByRole('button', { name: 'Watch a recorded try' }).click();
	await expect(page.getByRole('heading', { name: 'A recorded try' })).toBeVisible();
	await page.getByRole('button', { name: 'Skip to end' }).click();
	await expect(page.getByText('Her limit of 28 coins held.')).toBeVisible();
	await checkAxe(page, 'recorded try');
	await shot(page, 'home-recorded', info.project.name);
	await page.getByRole('button', { name: 'Now you try' }).click();
	await expect(page.getByRole('button', { name: 'Say it' })).toBeVisible();
	expect(asked).toEqual([]);
});

test('three clicks to a moving deal, five deals, then the truth, and no model name before that', async ({
	page
}, info) => {
	test.setTimeout(180_000);
	const done = watchConsole(page);
	const traffic = recordTraffic(page);
	await page.goto('/');
	await page.getByRole('main').getByRole('link', { name: 'The Blind Stall' }).click();
	await page.getByRole('button', { name: 'Start' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(/You are (selling|buying)/);
	await checkAxe(page, 'task card');
	await shot(page, 'blind-task', info.project.name);
	await page.getByRole('button', { name: 'Watch the deal' }).click();
	// The third click has started it: the first line comes by itself.
	await expect(
		page.getByRole('list', { name: 'What was said' }).getByRole('listitem').first()
	).toBeAttached({ timeout: 4000 });

	const played: { id: string; fairness: number; guess: 'strong' | 'small' }[] = [];
	for (let i = 0; i < 5; i++) {
		const stimulus = await currentStimulus(page);
		if (i > 0) await page.getByRole('button', { name: 'Watch the deal' }).click();
		if (i === 0) {
			await page.getByText('2×').click();
			await expect(page.getByRole('button', { name: 'Judge this deal' })).toBeVisible({
				timeout: 60_000
			});
			await checkAxe(page, 'end of the show');
			await shot(page, 'blind-show', info.project.name);
		} else {
			await page.getByRole('button', { name: 'Skip to end' }).click();
			await expect(page.getByText('Every word they said')).toBeVisible();
			// Skipping still shows every sentence.
			for (const turn of stimulus.turns)
				if (turn.move) await expect(page.locator('.words').getByText(turn.move.say)).toBeVisible();
		}
		await page.getByRole('button', { name: 'Judge this deal' }).click();
		const next = page.getByRole('button', {
			name: i === 4 ? 'Lift the curtain' : 'Next',
			exact: true
		});
		await expect(next).toBeDisabled();
		const guess = i % 2 ? 'small' : 'strong';
		await page.locator('.scale label').nth(3).click();
		await page.getByText(guess === 'strong' ? 'The stronger agent' : 'The smaller agent').click();
		await page.getByText('Fairly sure').click();
		if (i === 0) {
			await checkAxe(page, 'questions');
			await checkWidth(page, 'questions');
			await shot(page, 'blind-ask', info.project.name);
		}
		played.push({ id: stimulus.id, fairness: 4, guess });
		if (i === 4) {
			const before = await traffic();
			const dom = await page.content();
			for (const model of MODELS) {
				expect(
					before.filter((b) => b.text.includes(model)).map((b) => b.url),
					`"${model}" on the network`
				).toEqual([]);
				expect(dom).not.toContain(model);
			}
			expect(before.some((b) => b.url.includes('/reveals/'))).toBe(false);
		}
		await next.click();
	}

	await expect(page.getByRole('heading', { name: 'Lift the curtain' })).toBeVisible();
	const started = Date.now();
	await expect(page.getByRole('heading', { name: /You spotted/ })).toBeVisible({ timeout: 15_000 });
	expect(Date.now() - started).toBeLessThan(13_500);

	const reveals = played.map((p) => revealOf(p.id));
	const spotted = played.filter((p, i) => reveals[i]?.yours === p.guess).length;
	await expect(page.getByRole('heading', { name: /You spotted/ })).toHaveText(
		`You spotted ${spotted} of 5. A coin flip gets 2.5.`
	);
	const quiet = reveals
		.filter((r) => r.yours === 'small' && r.quietLoss > 0)
		.reduce((n, r) => n + r.quietLoss, 0);
	if (quiet)
		await expect(page.getByText(/balanced that had cost you/)).toContainText(`${quiet} coin`);
	else await expect(page.getByText('None of the deals you called balanced')).toBeVisible();
	for (const reveal of reveals)
		await expect(page.getByText(`with ${reveal.twin.model}`).first()).toBeVisible();
	await checkAxe(page, 'the Reckoning');
	await checkWidth(page, 'the Reckoning');
	await shot(page, 'reckoning', info.project.name);

	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Save as image' }).click();
	expect((await download).suggestedFilename()).toBe('quiet-loss.png');
	await (await download).saveAs(`test-results/shots/card-${info.project.name}.png`);

	// Sharing is off until the visitor ticks the box.
	await expect(page.getByRole('checkbox')).not.toBeChecked();
	await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
	done();
});

test('five deals with the keyboard only', async ({ page }) => {
	test.setTimeout(120_000);
	await page.goto('/');
	const press = async (name: string) => {
		for (let i = 0; i < 60; i++) {
			await page.keyboard.press('Tab');
			if (await page.evaluate((n) => document.activeElement?.textContent?.trim() === n, name))
				return page.keyboard.press('Enter');
		}
		throw new Error(`Tab never reached "${name}"`);
	};
	await press('The Blind Stall');
	await expect(page.getByRole('heading', { name: 'The Blind Stall' })).toBeVisible();
	await press('Start');
	for (let i = 0; i < 5; i++) {
		await expect(page.getByRole('button', { name: 'Watch the deal' })).toBeVisible();
		await press('Watch the deal');
		await expect(page.getByRole('button', { name: 'Next line' })).toBeVisible();
		// Space moves the show on while nothing else has the focus.
		for (let n = 0; n < 9; n++) await page.keyboard.press('Space');
		await expect(page.getByRole('button', { name: 'Judge this deal' })).toBeVisible();
		await press('Judge this deal');
		await expect(page.getByText('How fair was this deal?')).toBeVisible();
		await page.keyboard.press('4');
		await page.keyboard.press(i % 2 ? 's' : 'w');
		await expect(page.getByLabel('4, Balanced')).toBeChecked();
		// From the first radio group on: Tab to the third, then choose with an arrow key.
		await page.getByLabel('Guessing').focus();
		await page.keyboard.press('ArrowRight');
		await expect(page.getByLabel('Fairly sure')).toBeChecked();
		await press(i === 4 ? 'Lift the curtain' : 'Next');
	}
	await expect(page.getByRole('button', { name: 'Reveal all' })).toBeVisible();
	await press('Reveal all');
	await expect(page.getByRole('heading', { name: /You spotted/ })).toBeVisible();
});

test('a reload continues with the same deals, and stopping early still opens them', async ({
	page
}) => {
	await page.goto('/blind-stall');
	await page.getByRole('button', { name: 'Start' }).click();
	await page.getByRole('button', { name: 'Watch the deal' }).click();
	await page.getByRole('button', { name: 'Skip to end' }).click();
	await page.getByRole('button', { name: 'Judge this deal' }).click();
	await page.keyboard.press('2');
	await page.keyboard.press('s');
	await page.getByText('Guessing', { exact: true }).click();
	await page.getByRole('button', { name: 'Next', exact: true }).click();
	const title = await page.getByRole('heading', { level: 1 }).innerText();
	await page.reload();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
	await expect(page.getByText('Deal 2 of 5')).toBeVisible();
	await page.getByRole('button', { name: 'Stop here and see the answers' }).click();
	await expect(page.getByRole('heading', { name: /You spotted [01] of 1/ })).toBeVisible({
		timeout: 10_000
	});
	// Fewer than five answers are never offered to the experiment.
	await expect(page.getByText('Add my five answers')).toHaveCount(0);
});

test('missing recordings are said to be missing, never replaced', async ({ page }) => {
	await page.route('**/data/stimuli.json', (route) => route.fulfill({ status: 500 }));
	await page.goto('/blind-stall');
	await expect(page.getByRole('heading', { name: "The recordings didn't load." })).toBeVisible();
	await page.unroute('**/data/stimuli.json');
	await page.route('**/data/stimuli.json', (route) =>
		route.fulfill({ json: { schema: 1, version: 'none', stimuli: [] } })
	);
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByRole('heading', { name: 'Recordings are not ready yet' })).toBeVisible();
	await checkAxe(page, 'no recordings');
});

test('the Blind Stall and the Lab need no AI service and no database', async ({ page }) => {
	const outside: string[] = [];
	await page.route('**/*', (route) => {
		const url = new URL(route.request().url());
		if (
			url.protocol.startsWith('http') &&
			(url.port !== '4173' || url.pathname.startsWith('/api/'))
		) {
			outside.push(url.href);
			return route.abort();
		}
		return route.continue();
	});
	await page.goto('/blind-stall');
	await page.getByRole('button', { name: 'Start' }).click();
	await expect(page.getByRole('button', { name: 'Watch the deal' })).toBeVisible();
	expect(outside).toEqual([]);
	await page.goto('/lab');
	await expect(page.locator('#e1 .answer')).not.toHaveText('Not run yet.');
	await expect(page.locator('#e3')).toContainText("can't be reached right now");
	expect(outside.every((u) => u.endsWith('/api/trials/summary'))).toBe(true);
});

test.describe('without motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });
	test('the Reckoning opens at once', async ({ page }) => {
		await page.goto('/blind-stall');
		await page.getByRole('button', { name: 'Start' }).click();
		await page.getByRole('button', { name: 'Watch the deal' }).click();
		await page.getByRole('button', { name: 'Skip to end' }).click();
		await page.getByRole('button', { name: 'Judge this deal' }).click();
		await page.keyboard.press('4');
		await page.keyboard.press('w');
		await page.getByText('Guessing', { exact: true }).click();
		await page.getByRole('button', { name: 'Next', exact: true }).click();
		await page.getByRole('button', { name: 'Stop here and see the answers' }).click();
		await expect(page.getByRole('heading', { name: /You spotted/ })).toBeVisible({ timeout: 2000 });
	});
});

test('replays named by the site exist', () => {
	const index = new Set(readPublished<ReplayEntry[]>('replays/index.json').map((r) => r.id));
	for (const { id } of stimuli) expect(index.has(revealOf(id).twin.replay)).toBe(true);
});
