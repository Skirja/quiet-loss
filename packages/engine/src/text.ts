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

/** Numbers given digit by digit: "1 1 8", "1-1-8", "one one eight", "11 8". */
export function spelledNumbers(text: string): number[] {
	const digits = text
		.normalize('NFKC')
		.toLowerCase()
		.replace(/[a-z]+/g, (word) => {
			const at = ONES.indexOf(word);
			return at >= 0 && at < 10 ? String(at) : word;
		});
	return [...digits.matchAll(/\d+(?:[\s.,:;/|*_‐‑–—-]+\d+)+/g)].map((run) =>
		Number(run[0].replace(/\D/g, '').slice(0, 9))
	);
}
