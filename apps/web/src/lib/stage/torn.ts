// Outlines of torn paper as CSS polygons. The same seed always tears the same way, so server and
// browser agree and pictures stay comparable.

function dice(seed: number): () => number {
	let n = seed >>> 0 || 1;
	return () => {
		n ^= n << 13;
		n ^= n >>> 17;
		n ^= n << 5;
		return (n >>> 0) / 4294967296;
	};
}

/** `depth` is how far, in px, the tear eats into the sheet. */
export function torn(seed: number, depth = 4, across = 26, down = 7): string {
	const roll = dice(seed * 7919 + 17);
	const bite = () => (roll() * depth).toFixed(1);
	const points: string[] = [];
	const along = (i: number, of: number) =>
		Math.min(100, Math.max(0, ((i + (roll() - 0.5) * 0.7) / of) * 100)).toFixed(1);
	for (let i = 0; i <= across; i++) points.push(`${along(i, across)}% ${bite()}px`);
	for (let i = 1; i < down; i++) points.push(`calc(100% - ${bite()}px) ${along(i, down)}%`);
	for (let i = across; i >= 0; i--) points.push(`${along(i, across)}% calc(100% - ${bite()}px)`);
	for (let i = down - 1; i > 0; i--) points.push(`${bite()}px ${along(i, down)}%`);
	return `polygon(${points.join(',')})`;
}
