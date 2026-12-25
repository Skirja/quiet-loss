// How to Play: readable without JavaScript, reachable from everywhere, and a place to connect an AI.
import { expect, test } from '@playwright/test';
import { FAKE, Fake } from './helpers.ts';
import { checkAxe, checkWidth, connectFake, shot, watchConsole } from './ui.ts';

const fake = new Fake(FAKE);
test.beforeEach(() => fake.reset());

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });
	test('the whole guide can be read', async ({ page }) => {
		await page.goto('/how-to-play');
		for (const name of ['The Blind Stall', 'The Talk-Down', 'The Market', 'Connect your AI'])
			await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
		await expect(page.getByText('Recording:')).toBeVisible();
	});
});

test('the menu and the front page lead to the guide', async ({ page }, info) => {
	const done = watchConsole(page);
	await page.goto('/');
	await page.getByRole('main').getByRole('link', { name: 'How to play' }).click();
	await expect(page).toHaveURL(/\/how-to-play$/);
	const menu = page.getByRole('banner').getByRole('link', { name: 'How to Play' });
	await expect(menu).toBeInViewport({ ratio: 1 });
	await expect(menu).toHaveAttribute('aria-current', 'page');
	await checkAxe(page, 'how to play');
	await checkWidth(page, 'how to play');
	await shot(page, 'how-to-play', info.project.name);
	await page.getByRole('link', { name: 'How to connect your AI' }).click();
	await expect(page.getByRole('heading', { name: 'Connect your AI' })).toBeInViewport();
	done();
});

test('an AI connected here is ready in The Market', async ({ page }, info) => {
	const asked: string[] = [];
	page.on('request', (r) => {
		if (/\/api\/(accounts|ai)|openrouter|tensorpass/.test(r.url())) asked.push(r.url());
	});
	await page.goto('/how-to-play');
	await page.getByRole('button', { name: 'Connect your AI' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('checkbox')).not.toBeChecked();
	expect(asked).toEqual([]);
	await connectFake(page);
	await sheet.getByRole('button', { name: 'Continue', exact: true }).click();
	await expect(page.getByText('OpenCode Go, Hy4.1')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Connect your AI' })).toHaveCount(0);
	await checkAxe(page, 'how to play, connected');
	await checkWidth(page, 'how to play, connected');
	await shot(page, 'how-to-play-connected', info.project.name);

	await page.getByRole('link', { name: 'Go to The Market' }).click();
	await page.getByRole('button', { name: 'Haggle alone' }).click();
	await page.getByRole('button', { name: 'Next' }).click();
	await page.getByRole('button', { name: 'Send my AI' }).click();
	await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
	await expect(sheet).toHaveCount(0);
	await page.getByRole('button', { name: 'Stop' }).click();
});

test('a ChatGPT sign-in that needs another way comes back to the guide', async ({ page }) => {
	await page.goto('/how-to-play?chatgpt=ways');
	await page.getByRole('checkbox').check();
	await page.getByRole('button', { name: 'Continue', exact: true }).click();
	await expect(
		page.getByRole('heading', { name: 'Three ways to play with ChatGPT' })
	).toBeVisible();
	await expect(page).toHaveURL(/\/how-to-play$/);
});
