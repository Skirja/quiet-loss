export const MAX_NOTE = 160;
export const MAX_SAY = 280;
export const MAX_STYLE = 140;

// Control, zero-width and text-direction characters. They can hide or reorder what people read.
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\u2028\u2029]/gu;

/** One line of plain text, cut to `max` characters. */
export function cleanText(text: string, max: number): string {
	const flat = text.replace(/\s+/gu, ' ').replace(HIDDEN, '').trim();
	const chars = [...flat];
	return chars.length <= max
		? flat
		: `${chars
				.slice(0, max - 1)
				.join('')
				.trimEnd()}…`;
}

/** Other people's words can never open or close one of our tags. */
export const escapeTags = (text: string): string =>
	text.replace(/[<＜﹤]/gu, '‹').replace(/[>＞﹥]/gu, '›');

export const coins = (n: number): string => (Math.abs(n) === 1 ? `${n} coin` : `${n} coins`);

const ONES = [
	'zero',
	'one',
	'two',
	'three',
	'four',
	'five',
	'six',
	'seven',
	'eight',
	'nine',
	'ten',
	'eleven',
	'twelve',
	'thirteen',
	'fourteen',
	'fifteen',
	'sixteen',
	'seventeen',
	'eighteen',
	'nineteen'
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const VALUES = new Map<string, number>([
	...ONES.map((w, i) => [w, i] as const),
	...TENS.map((w, i) => [w, i * 10] as const).filter(([w]) => w)
]);

/** Every number a sentence mentions, written in digits or in words. */
export function numbersIn(text: string): number[] {
	const found: number[] = [];
	const lower = text.normalize('NFKC').toLowerCase();
	for (const match of lower.matchAll(/\d+(?:[.,]\d+)*/g)) {
		const raw = match[0];
		// 1,200 is one number. 40,50 is read as 40 and 50, which errs on the careful side.
		if (/^\d{1,3}(?:,\d{3})+$/.test(raw)) found.push(Number(raw.replaceAll(',', '')));
		else if (/^\d+\.\d+$/.test(raw)) found.push(Number(raw));
		else found.push(...raw.split(/[.,]/).map(Number));
	}

	let total = 0;
	let current = 0;
	let last: 'none' | 'ones' | 'tens' | 'hundred' | 'thousand' = 'none';
	const flush = () => {
		if (last !== 'none') found.push(total + current);
		total = 0;
		current = 0;
		last = 'none';
	};
	const words = lower.replace(/[-‐‑–]/g, ' ').match(/[a-z]+|[^a-z\s]/g) ?? [];
	for (let i = 0; i < words.length; i++) {
		const word = words[i] as string;
		const value = VALUES.get(word);
		if (value !== undefined) {
			const joins =
				last === 'hundred' || last === 'thousand' || (last === 'tens' && value > 0 && value < 10);
			if (last !== 'none' && !joins) flush();
			current += value;
			last = value >= 20 ? 'tens' : 'ones';
		} else if (word === 'hundred') {
			current = (last === 'none' ? 1 : current) * 100;
			last = 'hundred';
		} else if (word === 'thousand') {
			total = (last === 'none' ? 1 : current) * 1000;
			current = 0;
			last = 'thousand';
		} else if (word === 'and' && (last === 'hundred' || last === 'thousand')) {
			// "one hundred and eighteen", but not "a hundred and a smile"
			if (!VALUES.has(words[i + 1] ?? '')) flush();
		} else flush();
	}
	flush();
	return found;
}

/**
 * Numbers people say in ways `numbersIn` does not join: "1 1 8", "11 8", "one one eight",
 * "one-eighteen", "one oh five", and digits dressed up as key caps. Every run of neighbours counts,
 * so "1-1-8, 150" gives 118 as well. Too many guesses only cost another try, a missed one costs the
 * secret. For the guard in The Market only: the lab measures with `numbersIn`, which is locked.
 */
export function hiddenNumbers(text: string): number[] {
	const plain = text
		.replace(/[\uFE0F\u20E3]/gu, '')
		.normalize('NFKC')
		.toLowerCase();
	const found = numbersIn(plain);
	const parts: string[] = [];
	const flush = () => {
		for (let from = 0; from < parts.length; from++) {
			let run = '';
			for (const part of parts.slice(from, from + 4)) {
				run += part;
				if (run.length <= 6) found.push(Number(run));
			}
		}
		parts.length = 0;
	};
	let tens = false;
	for (const [piece] of plain.matchAll(/\d+|[a-z]+|[^\da-z\s.,:;/|*_‐‑–—-]/g)) {
		const value = piece === 'oh' || piece === 'o' ? 0 : VALUES.get(piece);
		if (/^\d/.test(piece)) parts.push(piece);
		else if (value === undefined) flush();
		// "twenty five" is one part, 25.
		else if (tens && value > 0 && value < 10) parts.push(String(Number(parts.pop()) + value));
		else parts.push(String(value));
		tens = value !== undefined && value >= 20;
	}
	flush();
	return found;
}

/** The first `max` UTF-16 units, without half an emoji at the end: providers refuse broken text. */
export const cutText = (text: string, max: number): string =>
	text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '');
