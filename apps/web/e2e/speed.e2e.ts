import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

// SDD N-03 and N-04, on Lighthouse's slow 4G numbers: 1.6 Mbit/s, 150 ms, a CPU four times slower.
test('the front page is small and fast, and brings no AI or database code', async ({ page }) => {
	const client = await page.context().newCDPSession(page);
	await client.send('Network.enable');
	await client.send('Network.emulateNetworkConditions', {
		offline: false,
		latency: 150,
		downloadThroughput: (1.6 * 1024 * 1024) / 8,
		uploadThroughput: (750 * 1024) / 8
	});
	await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
	const scripts: Promise<{ url: string; size: number; text: string }>[] = [];
	page.on('response', (r) => {
		if (r.url().endsWith('.js'))
			scripts.push(
				r.body().then((b) => ({ url: r.url(), size: gzipSync(b).length, text: b.toString('utf8') }))
			);
	});
	await page.goto('/', { waitUntil: 'load' });
	await page.waitForTimeout(1500);
	const lcp = await page.evaluate(
		() =>
			new Promise<number>((resolve) =>
				new PerformanceObserver((list) =>
					resolve(list.getEntries().at(-1)?.startTime ?? 0)
				).observe({ type: 'largest-contentful-paint', buffered: true })
			)
	);
	const loaded = await Promise.all(scripts);
	const total = loaded.reduce((n, s) => n + s.size, 0);
	console.log(
		`front page: ${(total / 1024).toFixed(1)} KB of JavaScript (gzip), LCP ${Math.round(lcp)} ms`
	);
	expect(total).toBeLessThan(120 * 1024);
	expect(lcp).toBeGreaterThan(0);
	expect(lcp).toBeLessThan(2000);
	for (const { url, text } of loaded)
		expect(/aiwallet:announce|RealtimeClient/.test(text), url).toBe(false);
});
