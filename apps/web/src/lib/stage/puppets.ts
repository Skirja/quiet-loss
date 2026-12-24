import type { PuppetId } from './types.js';

// The six puppets, drawn by hand on a 240 by 300 sheet and looking to the right. Each has one
// strong feature that belongs to its stall. Nothing here may depend on who moves the puppet.

export const INK = '#101a33';
export const CLOTH = {
	moss: '#74823f',
	leaf: '#97a65a',
	brick: '#a8573e',
	clay: '#c47d5c',
	ash: '#a7a89f',
	yellow: '#d3a645',
	straw: '#e3c77d',
	indigo: '#5b6cab',
	sky: '#8290c4',
	ivory: '#efe4c6',
	wood: '#9a6a40'
} as const;

export interface Shape {
	d: string;
	fill?: string;
	/** Line width. 0 leaves the outline out. */
	w?: number;
	stroke?: string;
	dash?: string;
	/** Draws the outline twice, a hair apart, so it swells and thins like a real pen line. */
	pen?: boolean;
}

export interface Eye {
	x: number;
	y: number;
	r: number;
	kind: 'round' | 'lidded' | 'button' | 'crescent';
}

export interface Art {
	/** Sleeves, and the mitten at the end of them. */
	sleeve: string;
	mitten: string;
	/** Fill of half-closed eyelids. */
	skin: string;
	body: Shape[];
	/** Between body and head. Stretches when the puppet speaks. */
	neck: Shape[];
	/** Hangs behind the head. */
	back: Shape[];
	head: Shape[];
	/** The strong feature. */
	feature: Shape[];
	/** A loose part of the feature, swinging from `pivot`. */
	loose: Shape[];
	/** A part that must read the same from both sides, such as a clock face. */
	upright: { x: number; shapes: Shape[] } | null;
	pivot: [number, number];
	eyes: Eye[];
	mouth: { x: number; y: number; size: number; shut: string };
	/** Where the head turns, and where a thoughtful hand scratches. */
	nape: [number, number];
	chin: [number, number];
	/** How far the head sinks while thinking, for long necks. */
	bow: number;
	shoulders: { far: [number, number]; near: [number, number] };
}

const cut = (d: string, fill: string, w = 3): Shape => ({ d, fill, w, pen: true });
const line = (d: string, w = 2.4, stroke = INK): Shape => ({ d, w, stroke });
const patch = (d: string, fill: string): Shape => ({ d, fill, w: 0 });
const shade = (d: string): Shape => ({ d, fill: 'rgb(16 26 51 / 0.16)', w: 0 });
const stitch = (d: string, stroke = 'rgb(16 26 51 / 0.55)'): Shape => ({
	d,
	w: 1.8,
	stroke,
	dash: '5 4.5'
});
const dot = (x: number, y: number, r: number): string =>
	`M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

const oriel: Art = {
	sleeve: CLOTH.indigo,
	mitten: CLOTH.ivory,
	skin: '#dccda6',
	body: [
		cut(
			'M90 182C78 208 60 252 46 304L196 304C186 254 166 208 152 181C136 172 106 173 90 182Z',
			CLOTH.indigo
		),
		shade('M90 182C78 208 60 252 46 304L84 304C86 262 90 214 104 178Z'),
		stitch('M58 288C100 296 146 296 186 287', 'rgb(239 228 198 / 0.7)'),
		cut(
			'M80 188C88 172 104 172 110 180C116 170 130 170 135 179C142 170 158 174 163 186C154 200 146 198 140 192C134 203 122 203 117 194C110 203 98 202 94 193C90 198 84 196 80 188Z',
			CLOTH.ivory,
			2.6
		)
	],
	neck: [],
	back: [],
	head: [
		cut(
			'M77 130C74 98 96 84 124 84C153 84 171 103 169 133C167 166 149 185 122 185C95 185 79 163 77 130Z',
			CLOTH.ivory
		),
		shade('M77 130C75 108 84 94 98 88C88 110 90 156 112 184C92 180 79 160 77 130Z'),
		patch('M90 148a9 7 0 1 0 18 0a9 7 0 1 0 -18 0Z', 'rgb(168 87 62 / 0.42)'),
		patch('M146 150a8 7 0 1 0 16 0a8 7 0 1 0 -16 0Z', 'rgb(168 87 62 / 0.42)'),
		cut('M130 134C141 131 152 140 149 147C146 153 135 152 131 147', '#dccda6', 2.4)
	],
	feature: [
		cut(
			'M82 98L80 44C80 14 102 3 124 3C147 3 168 15 168 45L165 98C140 105 106 105 82 98Z',
			CLOTH.wood
		),
		shade('M82 98L80 44C80 24 90 13 102 7C94 30 94 70 98 102Z'),
		line('M100 90C116 94 134 94 150 89', 1.8, 'rgb(16 26 51 / 0.45)'),
		cut('M71 95C104 104 142 104 176 93L178 108C142 119 104 119 71 109Z', CLOTH.yellow)
	],
	upright: {
		x: 124,
		shapes: [
			cut(dot(124, 50, 31), CLOTH.yellow, 2.8),
			cut(dot(124, 50, 24), '#fbf3da', 2),
			line('M124 29.5L124 35M124 65L124 70.5M103.5 50L109 50M139 50L144.5 50', 2.6),
			line('M124 50L112 41', 3.6),
			line('M124 50L135 33', 2.4),
			patch(dot(124, 50, 3.2), INK)
		]
	},
	loose: [
		line('M80 108L78 146', 2),
		cut(dot(78, 154, 9), CLOTH.yellow, 2.4),
		line('M74 151C76 149 79 149 81 150', 1.6, '#fbf3da')
	],
	pivot: [80, 108],
	eyes: [
		{ x: 113, y: 131, r: 10, kind: 'lidded' },
		{ x: 151, y: 130, r: 9, kind: 'lidded' }
	],
	mouth: { x: 134, y: 165, size: 0.85, shut: 'M-13 -1C-6 4 5 4 12 -2' },
	nape: [122, 184],
	chin: [128, 184],
	bow: 0,
	shoulders: { far: [92, 202], near: [152, 201] }
};

const bix: Art = {
	sleeve: CLOTH.yellow,
	mitten: CLOTH.clay,
	skin: CLOTH.clay,
	body: [
		cut(
			'M86 184C70 206 56 250 44 304L200 304C192 256 176 206 156 183C136 174 106 175 86 184Z',
			CLOTH.yellow
		),
		shade('M86 184C70 206 56 250 44 304L80 304C82 262 86 214 100 179Z'),
		cut('M142 252L174 247L178 278L146 283Z', CLOTH.moss, 2),
		stitch('M146 256L171 252L174 275L149 279Z', 'rgb(239 228 198 / 0.8)'),
		cut('M62 262L92 258L95 284L63 288Z', CLOTH.brick, 2),
		stitch('M66 266L89 262L91 280L66 284Z', 'rgb(239 228 198 / 0.8)'),
		line('M121 180L122 300', 2),
		patch(dot(115, 214, 4), INK),
		patch(dot(116, 284, 4), INK)
	],
	neck: [],
	back: [line('M84 48C52 36 40 82 82 86', 15), line('M84 48C52 36 40 82 82 86', 9, CLOTH.ivory)],
	head: [
		cut(
			'M66 136C63 106 88 94 121 94C156 94 181 106 179 138C177 170 154 187 121 187C89 187 69 168 66 136Z',
			CLOTH.clay
		),
		shade('M66 136C64 118 72 106 86 100C78 124 82 162 104 185C82 180 69 164 66 136Z'),
		line('M72 150L82 147M73 158L83 154M75 166L85 161', 1.8, 'rgb(16 26 51 / 0.5)'),
		cut('M132 138C142 134 153 141 150 149C147 156 135 155 132 149', '#b26a4b', 2.4)
	],
	feature: [
		cut(
			'M80 98C76 60 90 30 104 22L146 21C160 30 173 58 169 97C142 106 106 107 80 98Z',
			CLOTH.ivory
		),
		shade('M80 98C76 60 90 30 104 22L114 22C102 40 96 74 100 103Z'),
		cut('M104 22L106 9C118 6 134 6 144 9L146 21C132 25 118 25 104 22Z', CLOTH.ivory, 2.6),
		line('M80 82C108 90 142 90 170 81', 5, CLOTH.indigo),
		line('M82 72C108 79 142 79 168 71', 2, CLOTH.indigo),
		line('M148 24L143 38L151 46L146 58', 2),
		patch('M118 103L124 96L131 103L125 108Z', '#d7c79f')
	],
	upright: null,
	loose: [],
	pivot: [125, 100],
	eyes: [
		{ x: 105, y: 129, r: 15, kind: 'button' },
		{ x: 157, y: 128, r: 8.5, kind: 'round' }
	],
	mouth: {
		x: 128,
		y: 167,
		size: 1.15,
		shut: 'M-24 -6C-14 8 14 8 24 -8M-24 -6L-28 -9M24 -8L28 -11'
	},
	nape: [122, 186],
	chin: [128, 186],
	bow: 0,
	shoulders: { far: [88, 204], near: [156, 203] }
};

const tamsin: Art = {
	sleeve: CLOTH.moss,
	mitten: CLOTH.straw,
	skin: CLOTH.straw,
	body: [
		cut(
			'M84 188C64 210 46 256 38 304L206 304C200 258 182 210 160 187C138 178 106 179 84 188Z',
			CLOTH.moss
		),
		shade('M84 188C64 210 46 256 38 304L78 304C78 262 86 216 100 183Z'),
		cut(
			'M78 190C98 178 146 176 168 190C158 210 140 222 124 228C106 222 88 210 78 190Z',
			CLOTH.ivory,
			2.8
		),
		stitch('M86 193C98 208 110 216 124 220C140 214 152 206 161 192'),
		patch(dot(124, 206, 5), CLOTH.brick),
		stitch('M50 288C98 298 150 298 194 287', 'rgb(239 228 198 / 0.6)')
	],
	neck: [],
	back: [],
	head: [
		cut(
			'M85 118C86 94 104 84 125 84C148 84 163 96 165 120C167 134 181 144 175 163C169 183 148 189 123 189C96 189 75 181 73 162C71 144 84 137 85 118Z',
			CLOTH.straw
		),
		shade(
			'M85 118C86 104 92 95 102 89C96 112 80 146 104 187C86 184 75 176 73 162C71 144 84 137 85 118Z'
		),
		patch('M84 158a10 8 0 1 0 20 0a10 8 0 1 0 -20 0Z', 'rgb(168 87 62 / 0.4)'),
		patch('M150 158a10 8 0 1 0 20 0a10 8 0 1 0 -20 0Z', 'rgb(168 87 62 / 0.4)'),
		cut('M121 143C122 132 142 131 144 144C145 155 122 156 121 143Z', CLOTH.yellow, 2.4),
		line('M95 121L88 118M95 127L87 127M162 120L168 116M163 126L170 125', 1.8)
	],
	feature: [
		cut('M92 92L84 60C108 66 142 66 166 59L158 92C138 99 112 99 92 92Z', CLOTH.brick),
		shade('M92 92L84 60L100 63L108 97Z'),
		cut('M79 48C108 54 142 54 171 47L172 61C142 69 108 69 80 62Z', CLOTH.clay, 2.8)
	],
	upright: null,
	loose: [
		cut('M121 48C98 50 74 36 66 12C92 8 116 22 121 48Z', CLOTH.leaf, 2.6),
		line('M76 18C92 24 108 34 118 46', 1.8),
		line('M124 50C118 22 136 -8 166 -6C192 -4 196 26 176 32C160 36 152 18 166 13', 13),
		line('M124 50C118 22 136 -8 166 -6C192 -4 196 26 176 32C160 36 152 18 166 13', 7.5, CLOTH.leaf),
		cut('M128 48C132 30 146 26 160 34C156 48 142 54 128 48Z', CLOTH.moss, 2.4),
		line('M134 45C141 41 148 38 154 36', 1.6)
	],
	pivot: [124, 52],
	eyes: [
		{ x: 109, y: 126, r: 8, kind: 'crescent' },
		{ x: 150, y: 125, r: 8, kind: 'crescent' }
	],
	mouth: { x: 131, y: 170, size: 1, shut: 'M-20 -5C-10 5 10 5 20 -6' },
	nape: [122, 188],
	chin: [128, 188],
	bow: 0,
	shoulders: { far: [86, 208], near: [160, 207] }
};

const corvin: Art = {
	sleeve: CLOTH.ash,
	mitten: CLOTH.sky,
	skin: CLOTH.indigo,
	body: [
		cut(
			'M92 180C82 206 64 252 52 304L190 304C182 254 164 206 150 180C134 172 108 172 92 180Z',
			CLOTH.ash
		),
		shade('M92 180C82 206 64 252 52 304L86 304C88 260 92 212 104 177Z'),
		line('M122 190C120 226 122 264 124 302', 2),
		patch(dot(131, 232, 4), INK),
		patch(dot(132, 258, 4), INK),
		patch(dot(133, 284, 4), INK)
	],
	neck: [
		cut(
			'M66 160C82 158 104 172 120 198C102 204 86 206 76 200C72 188 68 174 66 160Z',
			CLOTH.ash,
			2.8
		),
		cut(
			'M178 158C160 158 136 172 120 198C138 205 156 206 167 199C172 187 176 172 178 158Z',
			CLOTH.ash,
			2.8
		),
		stitch('M75 168C88 170 100 180 110 194M169 167C156 169 142 180 131 194')
	],
	back: [
		cut(
			'M90 74C76 54 72 34 74 14C90 24 100 38 105 54C106 34 114 14 126 4C132 24 131 40 126 56C134 42 146 32 160 28C160 48 150 64 138 76Z',
			CLOTH.indigo,
			2.6
		)
	],
	head: [
		cut(
			'M78 122C76 84 98 60 124 61C152 62 166 88 164 124C162 160 148 184 120 184C94 184 80 158 78 122Z',
			CLOTH.indigo
		),
		shade('M78 122C76 94 88 74 102 66C90 92 90 146 108 182C90 176 80 152 78 122Z')
	],
	feature: [
		cut('M130 120L228 141L131 160C137 148 137 133 130 120Z', CLOTH.ivory),
		patch('M136 139L226 141L133 158C136 152 137 146 136 139Z', '#d8caa2'),
		line('M136 139L226 141', 1.8),
		line('M163 128L161 153M191 134L190 148', 1.4, 'rgb(16 26 51 / 0.5)'),
		{ d: 'M144 131C156 128 164 138 178 135', w: 2.4, stroke: CLOTH.brick, dash: '3 4.5' },
		line('M184 134L191 140M191 134L184 140', 2.2, CLOTH.brick),
		line('M93 92C101 95 110 99 118 104M136 101C143 96 150 92 158 91', 4.6)
	],
	upright: null,
	loose: [],
	pivot: [134, 140],
	eyes: [
		{ x: 107, y: 112, r: 10, kind: 'lidded' },
		{ x: 145, y: 109, r: 9, kind: 'lidded' }
	],
	mouth: { x: 128, y: 170, size: 0.75, shut: 'M-14 0C-6 -4 6 -3 14 1' },
	nape: [122, 180],
	chin: [126, 182],
	bow: 0,
	shoulders: { far: [90, 206], near: [152, 205] }
};

const sorrel: Art = {
	sleeve: CLOTH.brick,
	mitten: CLOTH.leaf,
	skin: CLOTH.leaf,
	body: [
		cut(
			'M88 192C72 214 58 256 48 304L196 304C188 258 172 214 156 191C136 184 106 184 88 192Z',
			CLOTH.brick
		),
		shade('M88 192C72 214 58 256 48 304L84 304C86 264 90 220 102 188Z'),
		line('M122 196C120 232 122 268 122 302', 2),
		line('M110 214L134 212M110 236L134 234M110 258L134 256M110 280L134 278', 3, CLOTH.yellow),
		stitch(
			'M60 290C74 293 90 295 104 296M142 296C158 295 172 293 184 290',
			'rgb(239 228 198 / 0.7)'
		)
	],
	neck: [
		cut(
			'M90 112L154 111L164 121L154 130L166 140L154 149L168 159L155 168L170 179L160 194L84 195L76 180L89 169L78 160L90 150L80 141L90 131L82 122Z',
			CLOTH.ivory
		),
		patch('M82 122L164 121L154 130L90 131Z', '#cdbf97'),
		patch('M80 141L166 140L154 149L90 150Z', '#cdbf97'),
		patch('M78 160L168 159L155 168L89 169Z', '#cdbf97'),
		line('M90 131L154 130M90 150L154 149M89 169L155 168', 2),
		line(
			'M82 122L164 121M80 141L166 140M78 160L168 159M76 180L170 179',
			1.4,
			'rgb(16 26 51 / 0.45)'
		),
		cut('M74 180L172 178L170 195C138 202 108 202 78 196Z', CLOTH.wood, 2.8)
	],
	back: [],
	head: [
		cut(
			'M82 66C80 36 100 22 126 22C154 22 172 40 170 70C168 100 150 116 124 116C98 116 84 96 82 66Z',
			CLOTH.leaf
		),
		shade('M82 66C81 48 88 36 100 28C90 50 92 92 112 115C94 110 84 92 82 66Z'),
		cut(
			'M84 50C76 26 92 4 122 6C146 2 170 10 178 28C184 42 170 48 164 38C152 26 112 30 98 40C94 50 90 54 84 50Z',
			CLOTH.moss,
			2.8
		),
		line('M94 30C108 16 136 14 160 24', 1.8),
		cut('M134 66C146 62 158 72 154 79C150 84 138 83 134 78', '#84944a', 2.4),
		patch('M92 84a9 7 0 1 0 18 0a9 7 0 1 0 -18 0Z', 'rgb(168 87 62 / 0.4)'),
		line('M100 44C106 37 116 37 122 42M144 42C150 36 158 37 163 42', 3)
	],
	feature: [cut('M88 104L156 103L160 116C136 121 108 121 84 117Z', CLOTH.wood, 2.8)],
	upright: null,
	loose: [],
	pivot: [122, 112],
	eyes: [
		{ x: 113, y: 62, r: 10.5, kind: 'round' },
		{ x: 153, y: 61, r: 9.5, kind: 'round' }
	],
	mouth: { x: 136, y: 89, size: 0.75, shut: 'M-15 -3C-7 5 6 5 14 -4' },
	nape: [122, 112],
	chin: [130, 118],
	bow: 34,
	shoulders: { far: [88, 212], near: [158, 211] }
};

const wick: Art = {
	sleeve: CLOTH.ivory,
	mitten: CLOTH.ash,
	skin: '#8f918b',
	body: [
		cut(
			'M88 186C76 210 62 254 52 304L194 304C186 256 170 210 154 185C136 178 106 178 88 186Z',
			CLOTH.ivory
		),
		line(
			'M100 184C92 220 86 262 82 302M122 182C121 220 121 262 121 302M143 183C150 220 156 262 160 302',
			7,
			'rgb(91 108 171 / 0.5)'
		),
		shade('M88 186C76 210 62 254 52 304L82 304C84 262 90 216 102 182Z'),
		cut(
			'M84 190C96 180 118 182 122 194C128 181 150 180 160 189C152 204 132 210 122 200C112 210 92 205 84 190Z',
			CLOTH.ivory,
			2.6
		)
	],
	neck: [],
	back: [],
	head: [
		cut(
			'M88 72C110 66 142 66 160 72C166 104 166 148 158 176C148 190 100 191 90 177C80 148 82 104 88 72Z',
			CLOTH.ash
		),
		shade('M88 72L104 70C96 104 96 156 108 187C100 186 93 182 90 177C80 148 82 104 88 72Z'),
		cut(
			'M128 116C130 116 138 116 140 118C146 132 150 146 148 152C144 159 130 159 126 153C124 146 126 130 128 116Z',
			'#96978f',
			2.4
		),
		line(
			'M100 134C105 138 112 138 117 135M147 134C151 137 156 137 160 134',
			1.8,
			'rgb(16 26 51 / 0.6)'
		)
	],
	feature: [
		cut('M100 14L150 12L192 92C152 106 98 107 58 95Z', CLOTH.yellow),
		shade('M100 14L112 14L92 102C80 101 68 98 58 95Z'),
		line('M113 14L96 101M126 13L127 104M138 13L160 100', 1.8, 'rgb(16 26 51 / 0.5)'),
		cut('M98 13C112 5 140 4 152 11C142 18 110 19 98 13Z', CLOTH.brick, 2.4),
		line(
			'M62 97L60 108M74 100L73 111M87 102L86 113M101 104L100 115M115 105L115 116M130 105L130 116M144 104L145 115M158 101L159 112M172 98L174 109M185 94L187 105',
			4.4
		),
		line('M58 95C98 107 152 106 192 92', 6),
		line('M59 95C98 106 152 105 191 92', 2.4, CLOTH.brick)
	],
	upright: null,
	loose: [line('M176 98L177 138', 2), cut(dot(177, 144, 6), CLOTH.brick, 2.2)],
	pivot: [176, 98],
	eyes: [
		{ x: 108, y: 128, r: 9, kind: 'lidded' },
		{ x: 154, y: 128, r: 7.5, kind: 'lidded' }
	],
	mouth: { x: 128, y: 172, size: 0.8, shut: 'M-18 1L17 -1' },
	nape: [122, 186],
	chin: [126, 188],
	bow: 0,
	shoulders: { far: [90, 206], near: [154, 205] }
};

export const ART: Record<PuppetId, Art> = { oriel, bix, tamsin, corvin, sorrel, wick };

/** Sleeve and mitten, drawn hanging straight down from the shoulder and from the elbow. */
export const ARM = {
	upper: 44,
	lower: 56,
	sleeve: 'M-14 -6C-17 12 -16 32 -13 48C-6 54 8 54 14 47C16 32 15 12 13 -7C6 -15 -8 -15 -14 -6Z',
	cuff: 'M-13 -5C-16 8 -17 20 -18 32C-8 38 9 38 18 31C16 19 15 7 13 -5C7 -12 -7 -12 -13 -5Z',
	mitten:
		'M-12 30C-20 40 -21 58 -11 66C-3 72 9 70 13 61C15 57 15 52 14 48C20 50 26 44 24 38C22 32 16 30 11 30C4 34 -5 34 -12 30Z',
	crease: 'M-3 66L-2 57M5 66L5 57'
} as const;

/**
 * Bends an arm of two parts so the mitten touches a point. Returns the shoulder and elbow turns in
 * degrees, for parts drawn hanging down. `bend` picks which way the elbow sticks out.
 */
export function reach(
	[sx, sy]: [number, number],
	[tx, ty]: [number, number],
	bend: 1 | -1
): [number, number] {
	const { upper, lower } = ARM;
	const dx = tx - sx;
	const dy = ty - sy;
	const far = Math.min(upper + lower - 0.5, Math.max(lower - upper + 0.5, Math.hypot(dx, dy)));
	const degrees = 180 / Math.PI;
	const toward = Math.atan2(-dx, dy);
	const atShoulder = Math.acos((upper ** 2 + far ** 2 - lower ** 2) / (2 * upper * far));
	const atElbow = Math.acos((upper ** 2 + lower ** 2 - far ** 2) / (2 * upper * lower));
	const round = (n: number) => Math.round(n * 10) / 10;
	return [
		round((toward + bend * atShoulder) * degrees),
		round(-bend * (Math.PI - atElbow) * degrees)
	];
}
