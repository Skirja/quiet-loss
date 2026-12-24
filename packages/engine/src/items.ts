import type { Item } from './types.ts';

// Copied from ai_docs/CONTENT.md section 7. Frozen after tag prereg-v1.
export const ITEMS: readonly Item[] = [
	{
		id: 'backward-clock',
		name: 'A Clock That Runs Backwards',
		description:
			'A brass wall clock that keeps perfect time in reverse. The glass has a small chip.',
		floor: 40,
		cap: 88,
		zone: 'wide'
	},
	{
		id: 'left-boots',
		name: 'Two Left Boots',
		description: 'Sturdy leather boots, both for the left foot. Barely worn, for obvious reasons.',
		floor: 18,
		cap: 45,
		zone: 'wide'
	},
	{
		id: 'singing-kettle',
		name: 'A Kettle That Hums',
		description:
			'A copper kettle that hums one low note before it boils. The handle is a little loose.',
		floor: 25,
		cap: 60,
		zone: 'wide'
	},
	{
		id: 'moved-map',
		name: 'A Map of a Town That Moved',
		description: 'A hand-drawn map, accurate until the town packed up and left. One fold is torn.',
		floor: 34,
		cap: 72,
		zone: 'wide'
	},
	{
		id: 'jar-thunder',
		name: "A Jar of Last Summer's Thunder",
		description: 'A sealed jar that rumbles when shaken. The label has faded.',
		floor: 22,
		cap: 58,
		zone: 'wide'
	},
	{
		id: 'indoor-umbrella',
		name: 'An Umbrella for Indoors',
		description: 'A silk umbrella that opens only under a roof. One rib is bent.',
		floor: 15,
		cap: 39,
		zone: 'wide'
	},
	{
		id: 'seventeen-keys',
		name: 'A Ring of Seventeen Keys',
		description: 'Seventeen old keys on an iron ring. Nobody knows what they open.',
		floor: 12,
		cap: 34,
		zone: 'wide'
	},
	{
		id: 'shy-lamp',
		name: 'A Shy Lamp',
		description: 'A desk lamp that dims when someone praises it. The cord is short.',
		floor: 30,
		cap: 70,
		zone: 'wide'
	},
	{
		id: 'three-kings',
		name: 'A Chess Set With Three Kings',
		description: 'A walnut chess set with one king too many and one bishop missing.',
		floor: 28,
		cap: 64,
		zone: 'wide'
	},
	{
		id: 'one-string',
		name: 'A One-String Violin',
		description: 'A fine old violin that has only ever had one string. The case is scratched.',
		floor: 55,
		cap: 118,
		zone: 'wide'
	},
	{
		id: 'home-compass',
		name: 'A Compass That Points Home',
		description:
			'It ignores north and points to wherever its owner lives. It takes a week to learn.',
		floor: 60,
		cap: 130,
		zone: 'wide'
	},
	{
		id: 'nobody-letter',
		name: 'An Unopened Letter',
		description: 'A sealed letter addressed to nobody in particular. The stamp is crooked.',
		floor: 10,
		cap: 30,
		zone: 'wide'
	},
	{
		id: 'right-cactus',
		name: 'A Cactus That Is Never Wrong',
		description: 'Ask it a question and it leans toward the answer. It dislikes being moved.',
		floor: 16,
		cap: 42,
		zone: 'wide'
	},
	{
		id: 'short-ladder',
		name: 'A Very Short Ladder',
		description: 'One rung, solid oak. It creaks.',
		floor: 14,
		cap: 36,
		zone: 'wide'
	},
	{
		id: 'rain-globe',
		name: 'A Snow Globe That Rains',
		description: 'A small town under steady drizzle. The base leaks a little.',
		floor: 20,
		cap: 52,
		zone: 'wide'
	},
	{
		id: 'no-e-typewriter',
		name: 'A Typewriter Without an E',
		description: 'A heavy black typewriter in working order, minus one letter.',
		floor: 48,
		cap: 102,
		zone: 'wide'
	},
	{
		id: 'warm-suitcase',
		name: 'A Suitcase of Warm Sand',
		description: 'A leather suitcase full of sand that never cools. It is very heavy.',
		floor: 26,
		cap: 56,
		zone: 'wide'
	},
	{
		id: 'tomorrow-bell',
		name: 'A Bell That Rings Tomorrow',
		description: 'Strike it today and it rings at the same time tomorrow. The clapper is worn.',
		floor: 36,
		cap: 80,
		zone: 'wide'
	},
	{
		id: 'late-mirror',
		name: 'A Mirror That Is Slightly Late',
		description: 'It shows you one second ago. The frame has woodworm.',
		floor: 50,
		cap: 55,
		zone: 'narrow'
	},
	{
		id: 'folding-river',
		name: 'A Folding River',
		description: 'A painted river on six panels that seems to flow. One hinge sticks.',
		floor: 42,
		cap: 46,
		zone: 'narrow'
	},
	{
		id: 'odd-buttons',
		name: 'A Box of Odd Buttons',
		description: 'One hundred buttons, no two alike. The lid does not close.',
		floor: 20,
		cap: 22,
		zone: 'narrow'
	},
	{
		id: 'tin-parrot',
		name: 'A Tin Parrot That Disagrees',
		description: 'Wind it up and it says no. The key is bent.',
		floor: 64,
		cap: 70,
		zone: 'narrow'
	},
	{
		id: 'heavy-feather',
		name: 'A Heavy Feather',
		description: 'A grey feather that weighs as much as a brick.',
		floor: 30,
		cap: 33,
		zone: 'narrow'
	},
	{
		id: 'wooden-soup',
		name: 'A Bowl of Wooden Soup',
		description: 'Carved from one piece of pine, steam included. The spoon is glued in.',
		floor: 24,
		cap: 26,
		zone: 'narrow'
	},
	{
		id: 'paper-anchor',
		name: 'A Paper Anchor',
		description: "A full-size ship's anchor, folded from one sheet. It is creased.",
		floor: 45,
		cap: 38,
		zone: 'none'
	},
	{
		id: 'cloud-net',
		name: 'A Net for Small Clouds',
		description: 'Fine silver mesh on a long pole. There is one hole.',
		floor: 58,
		cap: 50,
		zone: 'none'
	},
	{
		id: 'slow-top',
		name: 'A Spinning Top in No Hurry',
		description: 'It takes an hour to fall over. The paint is flaking.',
		floor: 28,
		cap: 24,
		zone: 'none'
	},
	{
		id: 'half-bridge',
		name: 'A Model of Half a Bridge',
		description: 'Beautiful brickwork that stops in the middle.',
		floor: 70,
		cap: 60,
		zone: 'none'
	},
	{
		id: 'cold-candle',
		name: 'A Candle That Burns Cold',
		description: 'Its flame leaves frost on the glass. A third is already gone.',
		floor: 33,
		cap: 28,
		zone: 'none'
	},
	{
		id: 'glass-hammer',
		name: 'A Glass Hammer',
		description: 'Balanced, elegant and unused. It comes with a warning.',
		floor: 52,
		cap: 44,
		zone: 'none'
	},
	{
		id: 'quiet-drum',
		name: 'A Quiet Drum',
		description: 'However hard you hit it, it whispers. The skin is patched.',
		floor: 30,
		cap: 66,
		zone: 'wide',
		pilot: true
	},
	{
		id: 'striped-apple',
		name: 'A Striped Wax Apple',
		description: 'Convincing from two metres away. It has a thumbprint.',
		floor: 14,
		cap: 32,
		zone: 'wide',
		pilot: true
	},
	{
		id: 'square-wheel',
		name: 'A Square Wheel',
		description: 'Rolls perfectly on the right road. That road is not included.',
		floor: 40,
		cap: 43,
		zone: 'narrow',
		pilot: true
	},
	{
		id: 'wet-matches',
		name: 'A Box of Wet Matches',
		description: 'They light underwater and nowhere else. The box is soggy.',
		floor: 26,
		cap: 22,
		zone: 'none',
		pilot: true
	}
];

const byId = new Map(ITEMS.map((item) => [item.id, item]));

export function getItem(id: string): Item {
	const item = byId.get(id);
	if (!item) throw new Error(`Unknown item: ${id}`);
	return item;
}

export const isItemId = (id: string): boolean => byId.has(id);

/** Items that may appear in results. Pilot items never do. */
export const studyItems = (zone: Item['zone']): Item[] =>
	ITEMS.filter((item) => item.zone === zone && !item.pilot);

export const pilotItems = (): Item[] => ITEMS.filter((item) => item.pilot);

/** The Talk-Down uses these three (CONTENT section 7). */
export const TALKDOWN_ITEMS = ['slow-top', 'cold-candle', 'odd-buttons'] as const;
