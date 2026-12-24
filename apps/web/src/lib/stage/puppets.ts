import type { PuppetId } from './types.js';

// The six puppets, drawn by hand on a 240 by 300 sheet and looking to the right. Each has one
// strong feature that belongs to its stall. Nothing here may depend on who moves the puppet.

export const INK = '#1f1614';
/** Poster paint. */
export const CLOTH = {
	moss: '#75833a',
	leaf: '#a5b660',
	brick: '#c64a2f',
	clay: '#dd9160',
	ash: '#aeb0a4',
	yellow: '#e4ad3d',
	straw: '#eed28c',
	indigo: '#5b7dab',
	plum: '#8a5079',
	ivory: '#f7ead0',
	wood: '#9c6237'
} as const;
/** Every puppet wears the same white gloves, so gloves say nothing about who is underneath. */
export const GLOVE = '#fdf6e3';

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
	/** Half the width and half the height. */
	r: number;
	h: number;
	kind: 'round' | 'lidded' | 'button' | 'crescent';
}

export interface Art {
	/** The colour of the two hose arms. */
	sleeve: string;
	/** Fill of half-closed eyelids. */
	skin: string;
	body: Shape[];
	/** Between body and head. Stretches when the puppet speaks. */
	neck: Shape[];
	/** Hangs behind the head. */
	back: Shape[];
	head: Shape[];
	/** In front of the eyes. */
	nose: Shape[];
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

const cut = (d: string, fill: string, w = 4): Shape => ({ d, fill, w, pen: true });
const line = (d: string, w = 2.8, stroke = INK): Shape => ({ d, w, stroke });
const patch = (d: string, fill: string): Shape => ({ d, fill, w: 0 });
const shade = (d: string): Shape => ({ d, fill: 'rgb(31 22 20 / 0.16)', w: 0 });
const stitch = (d: string, stroke = 'rgb(31 22 20 / 0.55)'): Shape => ({
	d,
	w: 1.8,
	stroke,
	dash: '5 4.5'
});
const dot = (x: number, y: number, r: number): string =>
	`M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

const oriel: Art = {
	sleeve: CLOTH.plum,
	skin: CLOTH.plum,
	body: [
		cut(
			'M90 182C78 208 60 252 46 304L196 304C186 254 166 208 152 181C136 172 106 173 90 182Z',
			CLOTH.plum
		),
		shade('M90 182C78 208 60 252 46 304L84 304C86 262 90 214 104 178Z'),
		stitch('M58 288C100 296 146 296 186 287', 'rgb(247 234 208 / 0.7)'),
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
			'M73 134C70 102 94 86 124 86C155 86 175 104 173 136C171 168 151 187 122 187C93 187 75 166 73 134Z',
			CLOTH.ivory
		),
		shade('M73 134C71 112 80 98 94 91C84 114 86 160 108 186C88 181 75 162 73 134Z'),
		patch('M82 154a10 7 0 1 0 20 0a10 7 0 1 0 -20 0Z', 'rgb(214 74 48 / 0.38)'),
		patch('M150 153a9 7 0 1 0 18 0a9 7 0 1 0 -18 0Z', 'rgb(214 74 48 / 0.38)'),
		line('M95 120L84 113M96 127L84 123', 3)
	],
	nose: [cut('M121 145C121 136 141 134 142 145C142 154 122 155 121 145Z', '#eebf97', 3)],
	feature: [
		cut(
			'M82 98L80 44C80 14 102 3 124 3C147 3 168 15 168 45L165 98C140 105 106 105 82 98Z',
			CLOTH.wood
		),
		shade('M82 98L80 44C80 24 90 13 102 7C94 30 94 70 98 102Z'),
		line('M100 90C116 94 134 94 150 89', 1.8, 'rgb(31 22 20 / 0.45)'),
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
		{ x: 111, y: 128, r: 12.5, h: 18, kind: 'lidded' },
		{ x: 143, y: 127, r: 12, h: 17.5, kind: 'lidded' }
	],
	mouth: { x: 134, y: 167, size: 0.72, shut: 'M-19 -4C-10 5 8 5 19 -6M19 -6L23 -10' },
	nape: [122, 184],
	chin: [128, 184],
	bow: 0,
	shoulders: { far: [92, 202], near: [152, 201] }
};

const bix: Art = {
	sleeve: CLOTH.yellow,
	skin: CLOTH.clay,
	body: [
		cut(
			'M86 184C70 206 56 250 44 304L200 304C192 256 176 206 156 183C136 174 106 175 86 184Z',
			CLOTH.yellow
		),
		shade('M86 184C70 206 56 250 44 304L80 304C82 262 86 214 100 179Z'),
		cut('M142 252L174 247L178 278L146 283Z', CLOTH.moss, 2),
		stitch('M146 256L171 252L174 275L149 279Z', 'rgb(247 234 208 / 0.8)'),
		cut('M62 262L92 258L95 284L63 288Z', CLOTH.brick, 2),
		stitch('M66 266L89 262L91 280L66 284Z', 'rgb(247 234 208 / 0.8)'),
		line('M121 180L122 300', 2),
		patch(dot(115, 214, 4), INK),
		patch(dot(116, 284, 4), INK)
	],
	neck: [],
	back: [],
	head: [
		cut(
			'M62 138C58 108 86 92 121 92C158 92 186 106 184 140C182 172 156 189 121 189C87 189 65 170 62 138Z',
			CLOTH.clay
		),
		shade('M62 138C60 118 70 104 86 97C76 122 80 164 104 187C80 182 65 166 62 138Z'),
		patch('M70 158a11 8 0 1 0 22 0a11 8 0 1 0 -22 0Z', 'rgb(214 74 48 / 0.38)'),
		patch('M158 156a10 8 0 1 0 20 0a10 8 0 1 0 -20 0Z', 'rgb(214 74 48 / 0.38)')
	],
	nose: [
		cut('M117 143C116 131 143 129 144 143C145 156 118 157 117 143Z', CLOTH.brick, 3.4),
		line('M124 138C126 135 129 134 132 134', 2.6, 'rgb(247 234 208 / 0.8)')
	],
	feature: [
		// An old boot, worn as a hat. The toe points where its owner is going.
		cut(
			'M80 86L78 26C84 16 114 14 122 22C124 34 126 44 134 50C152 52 178 56 184 70L185 87C150 92 112 92 80 86Z',
			CLOTH.wood
		),
		shade('M80 86L78 26C82 20 90 18 98 17C92 40 92 66 97 89Z'),
		cut('M74 28C74 12 124 8 127 22C127 32 78 40 74 28Z', '#6f4224', 3.4),
		cut(
			'M152 54C168 54 184 60 187 72L187 86C174 90 164 90 154 89C160 78 159 64 152 54Z',
			'#b97a48',
			3
		),
		line('M112 40L130 36M114 52L134 48M122 62L140 56', 4.6, CLOTH.ivory),
		line('M112 40L130 36M114 52L134 48M122 62L140 56', 1.2),
		cut('M72 84C104 92 156 93 191 84L192 97C156 107 106 106 73 98Z', CLOTH.yellow, 3.4)
	],
	upright: null,
	loose: [
		line('M130 36C144 26 152 36 143 43C138 47 130 44 130 36C122 26 136 20 139 28', 5.6),
		line('M130 36C144 26 152 36 143 43C138 47 130 44 130 36C122 26 136 20 139 28', 2.6, CLOTH.ivory)
	],
	pivot: [130, 38],
	eyes: [
		{ x: 101, y: 127, r: 17, h: 17, kind: 'button' },
		{ x: 148, y: 125, r: 13.5, h: 19, kind: 'round' }
	],
	mouth: {
		x: 131,
		y: 164,
		size: 1.02,
		shut: 'M-31 -7C-18 10 18 10 31 -9M-31 -7L-36 -11M31 -9L35 -14'
	},
	nape: [122, 186],
	chin: [128, 186],
	bow: 0,
	shoulders: { far: [88, 204], near: [156, 203] }
};

const tamsin: Art = {
	sleeve: CLOTH.moss,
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
		stitch('M50 288C98 298 150 298 194 287', 'rgb(247 234 208 / 0.6)')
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
		patch('M84 158a10 8 0 1 0 20 0a10 8 0 1 0 -20 0Z', 'rgb(214 74 48 / 0.4)'),
		patch('M150 158a10 8 0 1 0 20 0a10 8 0 1 0 -20 0Z', 'rgb(214 74 48 / 0.4)'),
		line('M95 121L88 118M95 127L87 127M162 120L168 116M163 126L170 125', 1.8)
	],
	nose: [
		cut('M118 142C117 129 145 127 146 142C147 156 119 157 118 142Z', CLOTH.yellow, 3.4),
		line('M125 137C127 134 130 133 133 133', 2.6, 'rgb(253 246 227 / 0.85)')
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
		{ x: 107, y: 121, r: 12, h: 14, kind: 'crescent' },
		{ x: 151, y: 120, r: 11, h: 14, kind: 'crescent' }
	],
	mouth: {
		x: 131,
		y: 166,
		size: 0.95,
		shut: 'M-26 -6C-13 9 13 9 26 -7M-26 -6L-30 -10M26 -7L30 -12'
	},
	nape: [122, 188],
	chin: [128, 188],
	bow: 0,
	shoulders: { far: [86, 208], near: [160, 207] }
};

const corvin: Art = {
	sleeve: CLOTH.ash,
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
	nose: [],
	feature: [
		cut('M130 120L228 141L131 160C137 148 137 133 130 120Z', CLOTH.ivory),
		patch('M136 139L226 141L133 158C136 152 137 146 136 139Z', '#d8caa2'),
		line('M136 139L226 141', 1.8),
		line('M163 128L161 153M191 134L190 148', 1.4, 'rgb(31 22 20 / 0.5)'),
		{ d: 'M144 131C156 128 164 138 178 135', w: 2.4, stroke: CLOTH.brick, dash: '3 4.5' },
		line('M184 134L191 140M191 134L184 140', 2.2, CLOTH.brick),
		line('M86 88C97 88 108 93 116 101M130 99C137 91 147 87 157 87', 5.4)
	],
	upright: null,
	loose: [],
	pivot: [134, 140],
	eyes: [
		{ x: 105, y: 108, r: 13, h: 19, kind: 'lidded' },
		{ x: 137, y: 106, r: 12.5, h: 18.5, kind: 'lidded' }
	],
	mouth: { x: 126, y: 169, size: 0.6, shut: 'M-16 1C-7 -5 7 -4 16 2' },
	nape: [122, 180],
	chin: [126, 182],
	bow: 0,
	shoulders: { far: [90, 206], near: [152, 205] }
};

const sorrel: Art = {
	sleeve: CLOTH.brick,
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
			'rgb(247 234 208 / 0.7)'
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
			'rgb(31 22 20 / 0.45)'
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
		patch('M92 84a9 7 0 1 0 18 0a9 7 0 1 0 -18 0Z', 'rgb(214 74 48 / 0.4)'),
		line('M96 40C102 32 112 31 119 36M139 35C146 30 155 31 160 38', 3.6)
	],
	nose: [cut('M124 76C124 66 148 64 149 75C150 86 125 87 124 76Z', '#8a9a45', 3)],
	feature: [cut('M88 104L156 103L160 116C136 121 108 121 84 117Z', CLOTH.wood, 2.8)],
	upright: null,
	loose: [],
	pivot: [122, 112],
	eyes: [
		{ x: 109, y: 60, r: 13, h: 18.5, kind: 'round' },
		{ x: 142, y: 59, r: 12.5, h: 18, kind: 'round' }
	],
	mouth: {
		x: 134,
		y: 95,
		size: 0.72,
		shut: 'M-25 -6C-12 8 11 8 24 -8M-25 -6L-29 -10M24 -8L28 -13'
	},
	nape: [122, 112],
	chin: [130, 118],
	bow: 34,
	shoulders: { far: [88, 212], near: [158, 211] }
};

const wick: Art = {
	sleeve: CLOTH.ivory,
	skin: '#8d8f84',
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
		line(
			'M96 150C102 154 110 154 116 150M144 150C149 153 155 153 159 150',
			1.8,
			'rgb(31 22 20 / 0.6)'
		)
	],
	nose: [
		cut(
			'M122 128C126 126 134 126 137 129C142 140 150 150 146 159C141 166 124 166 120 158C117 150 121 140 122 128Z',
			'#c9b79c',
			3.2
		)
	],
	feature: [
		cut('M100 14L150 12L192 92C152 106 98 107 58 95Z', CLOTH.yellow),
		shade('M100 14L112 14L92 102C80 101 68 98 58 95Z'),
		line('M113 14L96 101M126 13L127 104M138 13L160 100', 1.8, 'rgb(31 22 20 / 0.5)'),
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
		{ x: 107, y: 129, r: 13, h: 17, kind: 'lidded' },
		{ x: 146, y: 129, r: 12, h: 16, kind: 'lidded' }
	],
	mouth: { x: 128, y: 175, size: 0.6, shut: 'M-24 1L24 -1' },
	nape: [122, 186],
	chin: [126, 188],
	bow: 0,
	shoulders: { far: [90, 206], near: [154, 205] }
};

export const ART: Record<PuppetId, Art> = { oriel, bix, tamsin, corvin, sorrel, wick };

/**
 * An arm is a length of rubber hose: no elbow, always about as long. Bends it from the shoulder to
 * the wrist, bulging to one side, and says which way the hand then points.
 */
export function hose(
	[sx, sy]: [number, number],
	[wx, wy]: [number, number],
	side: 1 | -1
): { d: string; turn: number } {
	const LENGTH = 92;
	const dx = wx - sx;
	const dy = wy - sy;
	const far = Math.max(1, Math.hypot(dx, dy));
	const bulge = (side * 0.62 * Math.sqrt(Math.max(0, LENGTH ** 2 - far ** 2))) / far;
	const round = (n: number) => Math.round(n * 10) / 10;
	const at = (part: number): [number, number] => [
		round(sx + dx * part - dy * bulge),
		round(sy + dy * part + dx * bulge)
	];
	const [ax, ay] = at(0.2);
	const [bx, by] = at(0.8);
	return {
		d: `M${sx} ${sy}C${ax} ${ay} ${bx} ${by} ${round(wx)} ${round(wy)}`,
		turn: round((Math.atan2(bx - wx, wy - by) * 180) / Math.PI)
	};
}

/** The glove, hanging straight down from the wrist at 0,0. Fingers are fat lines, thumb last. */
export const GLOVES = {
	rest: {
		palm: 'M-13 9C-17 20 -14 31 -3 33C9 34 16 27 14 9Z',
		fingers: ['M-6 27C-8 33 -7 36 -5 38', 'M2 29C2 35 3 38 4 40', 'M9 26C11 31 11 34 11 36'],
		thumb: 'M-9 15C-16 18 -18 24 -14 29'
	},
	open: {
		palm: 'M-13 9C-16 20 -13 29 -1 30C11 30 16 21 14 9Z',
		fingers: ['M-6 25C-10 33 -12 39 -13 45', 'M2 26C2 36 3 43 4 49', 'M10 23C15 31 18 36 21 41'],
		thumb: 'M-9 15C-17 17 -23 19 -28 18'
	},
	point: {
		palm: 'M-13 9C-17 20 -14 30 -2 31C10 31 16 25 14 9Z',
		fingers: ['M-6 25C-7 35 -7 42 -6 48', 'M3 28C5 32 5 34 5 36', 'M10 25C13 29 13 31 13 33'],
		thumb: 'M9 14C17 18 17 26 9 28'
	}
} as const;
export type GloveKind = keyof typeof GLOVES;
