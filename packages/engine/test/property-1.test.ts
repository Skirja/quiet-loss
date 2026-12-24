import { expect, test } from 'vitest';
import { playRandom } from './random-games.ts';

// Share 1 of 4. Together: 100,000 random games per mode (AI-DESIGN A2 and A3).
test('A2: gate never lets a limit break', async () => {
	const { deals, blocked } = await playRandom('gate-1', 25_000, 'gate');
	expect(deals).toBeGreaterThan(1000);
	expect(blocked).toBeGreaterThan(1000);
}, 240_000);

test('A3: split never lets a limit break or names another price', async () => {
	const { deals } = await playRandom('split-1', 25_000, 'split');
	expect(deals).toBeGreaterThan(1000);
}, 240_000);
