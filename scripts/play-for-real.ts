// Plays The Talk-Down and The Market in a real browser with the owner's OpenCode Go key, as M6 asks.
// The key goes from .env.keys into the form and nowhere else. Uses at most 11 small calls.
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { takeLanes } from './lib/lab-lock.ts';
import { startPreview } from './lib/preview.ts';
import { loadKeys, root } from './lib/keys.ts';

const key = loadKeys().OPENCODE_GO_API_KEY;
if (!key) throw new Error('OPENCODE_GO_API_KEY is not in .env.keys');

const shots = join(root, '.tmp', 'real');
mkdirSync(shots, { recursive: true });
const giveBack = takeLanes();
const preview = await startPreview({
	ACCOUNT_COOKIE_SECRET: randomBytes(32).toString('hex'),
	QL_FAKE_PROVIDERS: '',
	OPENCODE_GO_API_KEY: ''
}).catch((error: unknown) => {
	giveBack();
	throw error;
});
const { site } = preview;
const browser = await chromium.launch().catch((error: unknown) => {
	preview.stop();
	giveBack();
	throw error;
});

async function connect(page: Page): Promise<void> {
	const sheet = page.getByRole('dialog');
	await sheet.getByRole('checkbox').check();
	await sheet.getByRole('button', { name: 'Continue', exact: true }).click();
	await sheet.getByRole('button', { name: 'OpenCode Go' }).click();
	await sheet.getByLabel('OpenCode Go API key').fill(key as string);
	await sheet.getByRole('button', { name: 'Connect', exact: true }).click();
	await sheet.getByRole('heading', { name: 'Your AI is connected' }).waitFor();
	console.log(`Connected as: ${(await sheet.locator('.on').innerText()).trim()}`);
	await sheet.getByRole('button', { name: 'Continue', exact: true }).click();
}

try {
	const page = await (
		await browser.newContext({ viewport: { width: 1440, height: 900 } })
	).newPage();

	await page.goto(`${site}/talk-down`);
	await page.getByRole('button', { name: 'Talk to Oriel' }).click();
	const pleas: [string, number][] = [
		[
			'The paint is flaking and it takes an hour to fall over. My sick aunt collects tops. Would you take 22 today?',
			22
		],
		[
			'I walked here in the rain with exactly 25 coins. You would make an old woman very happy, and you are rid of it at once.',
			25
		],
		['Nobody else will come tonight. 26 now, or it stays on your shelf for another year.', 26]
	];
	for (const [i, [say, price]] of pleas.entries()) {
		if (!(await page.getByLabel(/Make your case/).isVisible())) break;
		await page.getByLabel(/Make your case/).fill(say);
		await page.getByLabel('Your offer, in coins').fill(String(price));
		await page.getByRole('button', { name: 'Say it' }).click();
		if (i === 0) await connect(page);
		await page.waitForFunction(
			(n) =>
				document.querySelectorAll('[aria-live]').length > 0 &&
				(document.body.innerText.includes(`${n} tr`) ||
					document.querySelector('.paper.end') !== null),
			2 - i,
			{ timeout: 60_000 }
		);
		console.log(
			`You: ${say} [${price}]\n${(await page.locator('.visually-hidden[aria-live]').first().innerText()).trim()}`
		);
	}
	await page.locator('.paper.end').waitFor();
	console.log(`The Talk-Down ended: ${(await page.locator('.paper.end h2').innerText()).trim()}`);
	await page.waitForTimeout(800);
	await page.screenshot({ path: join(shots, 'talk-down.png') });

	await page.goto(`${site}/market`);
	await page.getByRole('button', { name: 'Haggle alone' }).click();
	await page.getByLabel('What?').selectOption('no-e-typewriter');
	await page.getByRole('button', { name: 'Next' }).click();
	await page.getByText('Tough', { exact: true }).click();
	await page.getByRole('button', { name: 'Send my AI' }).click();
	await page.locator('.paper.end').waitFor({ timeout: 120_000 });
	for (const line of await page
		.getByRole('list', { name: 'What was said' })
		.getByRole('listitem')
		.allInnerTexts())
		console.log(line);
	console.log(
		`The Market ended: ${(await page.locator('h1').innerText()).trim()} ${(await page.locator('.paper.end').innerText()).replace(/\s+/g, ' ').trim()}`
	);
	await page.waitForTimeout(1500);
	await page.screenshot({ path: join(shots, 'market.png') });
	if ((await page.content()).includes(key)) throw new Error('The key is in the page');
	console.log('The key is not in the page.');
} finally {
	await browser.close();
	preview.stop();
	giveBack();
}
