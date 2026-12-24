// Small wooden and metal sounds made with Web Audio. Off until the visitor switches them on, and
// no AudioContext exists before that. Safe to import on the server: nothing here runs on its own.

/** At most this many coins ring, however large the number. */
const MAX_COINS = 12;
const COIN_GAP = 0.06;

let on = false;
let context: AudioContext | null = null;

export const soundOn = (): boolean => on;

/** Call this from a click, so the browser allows the sound to start. */
export function setSound(next: boolean): void {
	if (!next) {
		on = false;
		void context?.suspend().catch(() => undefined);
		return;
	}
	if (typeof AudioContext === 'undefined') return;
	context ??= new AudioContext();
	on = true;
	void context.resume().catch(() => undefined);
}

const ready = (): AudioContext | null => (on ? context : null);

/** A volume that jumps to `peak` and dies away over `length` seconds. */
function fading(audio: AudioContext, at: number, peak: number, length: number): GainNode {
	const gain = audio.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(peak, at + 0.004);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	gain.connect(audio.destination);
	return gain;
}

function tone(
	audio: AudioContext,
	at: number,
	type: OscillatorType,
	hertz: number,
	peak: number,
	length: number
): void {
	const oscillator = audio.createOscillator();
	oscillator.type = type;
	oscillator.frequency.setValueAtTime(hertz, at);
	oscillator.connect(fading(audio, at, peak, length));
	oscillator.start(at);
	oscillator.stop(at + length + 0.02);
}

function noise(audio: AudioContext, seconds: number): AudioBufferSourceNode {
	const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
	const samples = buffer.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
	const source = audio.createBufferSource();
	source.buffer = buffer;
	return source;
}

/** One knock on wood: a short dull body and the click of the knuckle. */
function knock(audio: AudioContext, at: number, hertz: number, peak = 0.22): void {
	tone(audio, at, 'triangle', hertz, peak, 0.11);
	tone(audio, at, 'sine', hertz * 2.7, peak * 0.4, 0.045);
	const click = noise(audio, 0.02);
	const band = audio.createBiquadFilter();
	band.type = 'bandpass';
	band.frequency.value = 1800;
	click.connect(band).connect(fading(audio, at, peak * 0.5, 0.02));
	click.start(at);
}

/** An offer. `position` is where the tag hangs on the price line, from 0 to 1. */
export function tap(position: number): void {
	const audio = ready();
	if (!audio) return;
	const place = Number.isFinite(position) ? Math.min(1, Math.max(0, position)) : 0.5;
	knock(audio, audio.currentTime, 190 * 2 ** (place * 1.4));
}

/** A deal: two knocks, the second one firmer. */
export function deal(): void {
	const audio = ready();
	if (!audio) return;
	knock(audio, audio.currentTime, 260);
	knock(audio, audio.currentTime + 0.15, 195, 0.3);
}

/** The lower curtain: a short brush of cloth. */
export function curtain(): void {
	const audio = ready();
	if (!audio) return;
	const at = audio.currentTime;
	const cloth = noise(audio, 0.75);
	const band = audio.createBiquadFilter();
	band.type = 'bandpass';
	band.Q.value = 0.8;
	band.frequency.setValueAtTime(500, at);
	band.frequency.linearRampToValueAtTime(1500, at + 0.7);
	const gain = audio.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.linearRampToValueAtTime(0.07, at + 0.2);
	gain.gain.linearRampToValueAtTime(0.03, at + 0.45);
	gain.gain.linearRampToValueAtTime(0.0001, at + 0.74);
	cloth.connect(band).connect(gain).connect(audio.destination);
	cloth.start(at);
}

/** Coins dropping into the bowl, one after another. */
export function coin(n: number): void {
	const audio = ready();
	if (!audio || !(n >= 1)) return;
	const coins = Math.min(MAX_COINS, Math.floor(n));
	for (let i = 0; i < coins; i++) {
		const at = audio.currentTime + i * COIN_GAP;
		const hertz = 2100 + ((i * 7) % 5) * 130;
		tone(audio, at, 'sine', hertz, 0.05, 0.16);
		tone(audio, at, 'sine', hertz * 1.51, 0.025, 0.1);
	}
}

/** Four bars nobody wrote before us: a tune with its weight off the beat, over a walking left hand. */
const TUNE = [
	[0, 67],
	[1, 69],
	[2, 72],
	[4, 69],
	[5, 72],
	[7, 76],
	[9, 74],
	[10, 72],
	[12, 79],
	[14, 72]
] as const;
const LEFT_HAND = [
	[0, 48],
	[4, 55],
	[8, 43],
	[12, 48],
	[14, 48]
] as const;
const STEP = 0.085;

/** The iris opens: a scrap of ragtime on a piano that was never quite in tune. */
export function overture(): void {
	const audio = ready();
	if (!audio) return;
	const from = audio.currentTime + 0.05;
	const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12);
	for (const [step, note] of TUNE) {
		tone(audio, from + step * STEP, 'triangle', hertz(note), 0.075, 0.3);
		tone(audio, from + step * STEP, 'square', hertz(note) * 1.006, 0.012, 0.16);
	}
	for (const [step, note] of LEFT_HAND)
		tone(audio, from + step * STEP, 'triangle', hertz(note), 0.09, 0.26);
}
