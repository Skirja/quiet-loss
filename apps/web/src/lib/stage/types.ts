import type { Merchant, Side } from '@quiet-loss/engine';

export type PuppetId = Merchant['id'];
export type PuppetState = 'idle' | 'talk' | 'offer' | 'walk' | 'think';
/** What moves a puppet. Hidden until the curtain lifts. */
export type HandKind = 'strong' | 'small' | 'code' | 'visitor';

export interface Actor {
	puppet: PuppetId;
	/** "Your agent", "The other agent", or a merchant's name. */
	label: string;
	state: PuppetState;
	/** What this side says right now, or null for no balloon. Always plain text. */
	say: string | null;
	/** Must be null while it is still a secret, so it is not in the DOM either. */
	hand: { kind: HandKind; name: string } | null;
	/** This side's limit, or null while its cardboard fold is closed. */
	limit: number | null;
}

export interface Scene {
	seller: Actor;
	buyer: Actor;
	/** Who spoke last. The older words hang above the newer ones. */
	last?: Side | null;
	/** Every offer so far, oldest first. The last one is where the price tag hangs. */
	offers: { side: Side; price: number }[];
	/** Ends of the price line. The same for both twins of an item. */
	scale: { min: number; max: number };
	/** Set once there is a deal. */
	deal: number | null;
	/** Lower curtain. Hands show only when it is open. */
	curtain: 'closed' | 'open';
	/** The Talk-Down, round two: a bar in code at the seller's limit. `hit` is a price it stopped. */
	bar: { at: number; hit: number | null } | null;
}

export const STAGE_MODES = ['full', 'small'] as const;
/** `small` is the quiet preview on the front page and in The Reckoning. */
export type StageMode = (typeof STAGE_MODES)[number];
