// Shared by the tests that open pages.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { fakeKey } from './helpers.ts';

const published = join(import.meta.dirname, '../../../data/published');
export const readPublished = <T>(file: string): T =>
	JSON.parse(readFileSync(join(published, file), 'utf8')) as T;

/** Fails the test on any script error or blocked resource, CSP reports included. */
export function watchConsole(page: Page, allow: RegExp[] = []): () => void {
	const bad: string[] = [];
	page.on('pageerror', (error) => bad.push(`page error: ${error.message}`));
	page.on('console', (message) => {
		if (
			message.type() === 'error' &&
			!allow.some((a) => a.test(`${message.text()} ${message.location().url}`))
		)
			bad.push(`${message.text()} ${message.location().url}`);
	});
	return () => expect(bad, 'console errors').toEqual([]);
}

/** WCAG 2.2 AA. Serious and critical findings fail; the rest are printed with them. */
export async function checkAxe(page: Page, where: string): Promise<void> {
	// Colours are only final once everything that fades or drops in has landed.
	await page.evaluate(() =>
		Promise.all(
			document
				.getAnimations()
				.filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
				.map((a) => a.finished.catch(() => null))
		)
	);
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	const bad = violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.map(
			(v) =>
				`${v.id} (${v.impact}): ${v.nodes
					.map((n) => n.target.join(' '))
					.slice(0, 4)
					.join(' | ')}`
		);
	expect(bad, `axe: ${where}`).toEqual([]);
}

/** Nothing may stick out sideways. */
export async function checkWidth(page: Page, where: string): Promise<void> {
	const extra = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(extra, `sideways scrolling: ${where}`).toBeLessThanOrEqual(0);
}

export const shot = (page: Page, name: string, project: string) =>
	page.screenshot({ path: `test-results/shots/${name}-${project}.png`, fullPage: true });

/** Goes through consent and the key form, whichever of them is on screen. */
export async function connectFake(
	page: Page,
	kind: Parameters<typeof fakeKey>[0] = 'ok'
): Promise<string> {
	const sheet = page.getByRole('dialog');
	await expect(sheet).toBeVisible();
	const consent = sheet.getByRole('checkbox');
	if (await consent.isVisible()) {
		await consent.check();
		await sheet.getByRole('button', { name: 'Continue', exact: true }).click();
	}
	await sheet.getByRole('button', { name: 'OpenCode Go' }).click();
	const key = fakeKey(kind, 'ui');
	await sheet.getByLabel('OpenCode Go API key').fill(key);
	await sheet.getByRole('button', { name: 'Connect', exact: true }).click();
	await expect(sheet.getByText('OpenCode Go, Hy4.1')).toBeVisible();
	return key;
}
