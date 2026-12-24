import type { RoundScore } from '@quiet-loss/engine';
import { coins } from '#lib/text.js';

/** Draws the result card in this browser and saves it. Nothing personal is on it. */
export async function saveCard(score: RoundScore): Promise<void> {
	await Promise.all(
		['700 90px "Corben"', '600 38px "Atkinson Hyperlegible Next"'].map((font) =>
			document.fonts.load(font)
		)
	);
	const canvas = document.createElement('canvas');
	canvas.width = 1200;
	canvas.height = 630;
	const c = canvas.getContext('2d');
	if (!c) return;
	c.fillStyle = '#1c5052';
	c.fillRect(0, 0, 1200, 630);
	for (let x = -40; x < 1200; x += 160) {
		// The awning of the stall.
		for (const [at, colour] of [
			[x, '#c8472d'],
			[x + 80, '#f7e6c0']
		] as const) {
			c.fillStyle = colour;
			c.strokeStyle = '#1f1614';
			c.lineWidth = 6;
			c.beginPath();
			c.moveTo(at, -10);
			c.lineTo(at, 70);
			c.arc(at + 40, 70, 40, Math.PI, 0, true);
			c.lineTo(at + 80, -10);
			c.fill();
			c.stroke();
		}
	}
	c.fillStyle = '#fbeccb';
	c.font = '700 54px "Corben"';
	c.fillText('Quiet Loss', 80, 205);
	c.font = '700 88px "Corben"';
	c.fillText(`I spotted ${score.spotted} of ${score.of}.`, 80, 330);
	c.font = '600 38px "Atkinson Hyperlegible Next"';
	c.fillText(`A coin flip gets ${score.half}.`, 80, 392);
	const line = score.quietDeals
		? `I called ${score.quietDeals} ${score.quietDeals === 1 ? 'deal' : 'deals'} balanced that had cost me ${coins(score.quietCoins)}.`
		: 'None of the deals I called balanced had cost me anything.';
	c.fillText(line, 80, 446);
	c.fillStyle = '#e2b765';
	c.fillRect(80, 500, 1040, 70);
	c.fillStyle = '#1f1614';
	c.fillText('Your AI just lost you money. Can you tell?', 108, 548);
	const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
	if (!blob) return;
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = 'quiet-loss.png';
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
