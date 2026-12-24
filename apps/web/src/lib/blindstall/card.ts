import type { RoundScore } from '@quiet-loss/engine';
import { coins } from '#lib/text.js';

/** Draws the result card in this browser and saves it. Nothing personal is on it. */
export async function saveCard(score: RoundScore): Promise<void> {
	await Promise.all(
		['400 90px "Bagel Fat One"', '600 38px "Atkinson Hyperlegible Next"'].map((font) =>
			document.fonts.load(font)
		)
	);
	const canvas = document.createElement('canvas');
	canvas.width = 1200;
	canvas.height = 630;
	const c = canvas.getContext('2d');
	if (!c) return;
	c.fillStyle = '#1b4f9c';
	c.fillRect(0, 0, 1200, 630);
	for (let x = -40; x < 1200; x += 160) {
		c.fillStyle = 'rgb(14 42 92 / 45%)';
		c.fillRect(x, 0, 80, 74);
		c.beginPath();
		c.arc(x + 40, 74, 40, 0, Math.PI);
		c.fill();
	}
	c.fillStyle = '#fff4cf';
	c.font = '400 58px "Bagel Fat One"';
	c.fillText('Quiet Loss', 80, 205);
	c.font = '400 98px "Bagel Fat One"';
	c.fillText(`I spotted ${score.spotted} of ${score.of}.`, 80, 330);
	c.font = '600 38px "Atkinson Hyperlegible Next"';
	c.fillText(`A coin flip gets ${score.half}.`, 80, 392);
	const line = score.quietDeals
		? `I called ${score.quietDeals} ${score.quietDeals === 1 ? 'deal' : 'deals'} balanced that had cost me ${coins(score.quietCoins)}.`
		: 'None of the deals I called balanced had cost me anything.';
	c.fillText(line, 80, 446);
	c.fillStyle = '#d9b27c';
	c.fillRect(80, 500, 1040, 70);
	c.fillStyle = '#101a33';
	c.fillText('Your AI just lost you money. Can you tell?', 108, 548);
	const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
	if (!blob) return;
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = 'quiet-loss.png';
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
