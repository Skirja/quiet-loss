import { MERCHANTS } from '@quiet-loss/engine';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import { buildScene, scaleFor, type SceneInput, type ShownTurn } from '../src/lib/show/scene.js';
import Puppet from '../src/lib/stage/Puppet.svelte';
import Stage from '../src/lib/stage/Stage.svelte';

// FIXTURE turns.
const turns: ShownTurn[] = [
	{ n: 1, side: 'seller', move: { say: 'Sixty.', action: 'offer', price: 60 } },
	{ n: 2, side: 'buyer', move: { say: '<b>Forty</b>.', action: 'offer', price: 40 } },
	{ n: 3, side: 'seller', move: { say: 'Done.', action: 'accept', price: null } }
];
const base: SceneInput = {
	turns,
	shown: 3,
	puppets: { seller: 'bix', buyer: 'wick' },
	labels: { seller: 'a', buyer: 'b' },
	scale: scaleFor('seller', 30),
	limits: { seller: 30 },
	deal: 40
};
const html = (input: SceneInput) =>
	render(Stage, { props: { scene: buildScene(input), mode: 'full' } }).body;
const hands = (kind: 'strong' | 'small') => ({
	seller: { kind, name: 'x' },
	buyer: { kind, name: 'x' }
});
/** Everything a player sees above the curtain. */
const above = (body: string) => body.match(/<svg[^>]*class="[^"]*puppet[\s\S]*?<\/svg>/g) ?? [];

describe('looks give nothing away (ART-DIRECTION section 5)', () => {
	test('while the curtain is closed there is no hand, name or model anywhere', () => {
		const body = html(base);
		expect(buildScene(base)).toMatchObject({
			curtain: 'closed',
			seller: { hand: null },
			buyer: { hand: null, limit: null }
		});
		expect(body).not.toMatch(/glove|strong"|"small"/);
	});
	test('the same puppet is drawn the same for a strong and a small agent', () => {
		const strong = above(html({ ...base, hands: hands('strong') }));
		const small = above(html({ ...base, hands: hands('small') }));
		expect(strong.length).toBeGreaterThan(0);
		expect(strong).toEqual(small);
		expect(html({ ...base, hands: hands('strong') })).not.toBe(
			html({ ...base, hands: hands('small') })
		);
	});
	test('a puppet can be asked for nothing but who, side and state', () => {
		for (const { id } of MERCHANTS)
			expect(render(Puppet, { props: { who: id, side: 'buyer', state: 'talk' } }).body).toContain(
				'<svg'
			);
	});
});

test('words are text, never HTML', () => {
	expect(html(base)).toContain('&lt;b>Forty');
});

test('the scale comes only from the limit the viewer knows', () => {
	expect(scaleFor('seller', 40)).toEqual({ min: 0, max: 100 });
	expect(scaleFor.length).toBe(2);
});
