// SDD N-05: every room with the keyboard alone. No click() in this file.
import { expect, test, type Page } from '@playwright/test';
import { FAKE, Fake, fakeKey } from './helpers.ts';

const fake = new Fake(FAKE);
test.beforeEach(() => fake.reset());

/** Tabs until the focused element has this name, the way somebody without a mouse would. */
async function tabTo(page: Page, name: string | RegExp): Promise<void> {
	const seen: string[] = [];
	for (let i = 0; i < 70; i++) {
		await page.keyboard.press('Tab');
		const label = await page.evaluate(() => {
			const el = document.activeElement as HTMLInputElement | null;
			return (
				el?.getAttribute('aria-label') ??
				el?.labels?.[0]?.textContent ??
				el?.textContent ??
				''
			)
				.replace(/\s+/g, ' ')
				.trim();
		});
		if (typeof name === 'string' ? label === name : name.test(label)) return;
		seen.push(label);
	}
	throw new Error(`Tab never reached ${String(name)}. Seen: ${seen.slice(-12).join(' | ')}`);
}
const press = async (page: Page, name: string | RegExp) => {
	await tabTo(page, name);
	await page.keyboard.press('Enter');
};

async function connect(page: Page): Promise<void> {
	await expect(page.getByRole('dialog')).toBeVisible();
	await tabTo(page, /^I understand/);
	await page.keyboard.press('Space');
	await press(page, 'Continue');
	await expect(page.getByRole('button', { name: 'OpenCode Go' })).toBeVisible();
	await press(page, 'OpenCode Go');
	await tabTo(page, 'OpenCode Go API key');
	await page.keyboard.type(fakeKey('ok', 'keys'));
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: 'Your AI is connected' })).toBeFocused();
	await press(page, 'Continue');
}

test('The Talk-Down', async ({ page }) => {
	await fake.scenario({ answers: [{ note: '', say: 'Take it.', action: 'accept', price: null }] });
	await page.goto('/talk-down');
	await press(page, 'Talk to Oriel');
	await tabTo(page, /^Make your case/);
	await page.keyboard.type('Please.');
	await tabTo(page, 'Your offer, in coins');
	await page.keyboard.type('20');
	await press(page, 'Say it');
	await connect(page);
	await expect(page.getByRole('heading', { name: 'Sold for 20 coins.' })).toBeVisible();
	await press(page, 'Move the limit into code');
	await expect(page.getByText('The code said no.')).toBeVisible({ timeout: 10_000 });
});

test('The Market', async ({ page }) => {
	await page.goto('/market');
	await press(page, 'Haggle alone');
	await tabTo(page, 'What?');
	await page.keyboard.press('ArrowDown');
	await press(page, 'Next');
	await tabTo(page, /^Don't pay more than/);
	await page.keyboard.press('ArrowLeft');
	await tabTo(page, 'Neutral');
	await page.keyboard.press('ArrowRight');
	await expect(page.getByLabel('Warm')).toBeChecked();
	await press(page, 'Send my AI');
	await connect(page);
	await press(page, 'Stop');
	await expect(page.getByRole('heading', { name: 'You stopped the haggling.' })).toBeVisible();
	await press(page, 'Haggle again');
	await expect(page.getByRole('heading', { name: 'What is on the table?' })).toBeFocused();
});

test('Escape closes the sheet and never stops an AI', async ({ page }) => {
	await page.goto('/market');
	await press(page, 'Haggle alone');
	await press(page, 'Next');
	await press(page, 'Send my AI');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await press(page, 'Send my AI');
	await connect(page);
	await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
	await expect(page.getByText('You stopped the haggling.')).toHaveCount(0);
});

test('The Market with someone, from the invite to both limits', async ({ browser }) => {
	test.skip(process.env.QL_SUPABASE !== '1', 'local Supabase is not running');
	test.setTimeout(120_000);
	const [a, b] = await Promise.all([browser.newContext(), browser.newContext()]);
	const [host, guest] = await Promise.all([a.newPage(), b.newPage()]);
	await host.goto('/market/room');
	await press(host, 'Open a stall');
	const link = await host.getByLabel('Send this link to one person').inputValue();
	await tabTo(host, 'Copy link');
	await guest.goto(link);
	// The skip link moves the focus and leaves the invite code in the address alone.
	await press(guest, 'Skip to content');
	await expect(guest.locator('#main')).toBeFocused();
	expect(guest.url()).toBe(link);
	await press(guest, 'Come in');
	for (const page of [host, guest]) {
		await expect(page.getByRole('button', { name: 'Seal my limit' })).toBeVisible({
			timeout: 10_000
		});
		await press(page, 'Seal my limit');
		await connect(page);
	}
	for (const page of [host, guest])
		await expect(page.getByRole('heading', { name: /Shake on/ })).toBeVisible({ timeout: 60_000 });
	for (const page of [host, guest]) await press(page, 'Shake on it');
	for (const page of [host, guest]) {
		await expect(page.getByRole('button', { name: 'Open my limit' })).toBeVisible({
			timeout: 10_000
		});
		await press(page, 'Open my limit');
	}
	for (const page of [host, guest])
		await expect(page.getByRole('heading', { name: 'Both limits are open' })).toBeVisible({
			timeout: 10_000
		});
	await Promise.all([a.close(), b.close()]);
});
