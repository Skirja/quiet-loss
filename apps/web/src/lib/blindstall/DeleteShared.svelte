<script lang="ts">
	import type { BlindStall } from './game.svelte.js';

	/** Shown wherever this browser may still want its answers back, not only right after sending. */
	let { game }: { game: BlindStall } = $props();
	let step = $state<'idle' | 'busy' | 'gone' | 'failed'>('idle');
	const shared = $derived(game.browser.shared.length);
	const unsure = $derived((game.browser.unsure ?? []).length);

	async function remove() {
		step = 'busy';
		step = (await game.unshare()) ? 'gone' : 'failed';
	}
</script>

{#if shared || unsure}
	<p>
		{shared
			? `You added ${shared === 1 ? 'one round' : `${shared} rounds`} of answers to the experiment.`
			: 'Your answers may have arrived, although no reply came back.'}
		<button class="btn-link" onclick={remove} disabled={step === 'busy'}>Delete my answers</button>
	</p>
{/if}
{#if step === 'gone' && !shared && !unsure}<p role="status">Your answers are deleted.</p>
{:else if step === 'failed'}<p role="alert">
		They could not be deleted right now. Try again later.
	</p>{/if}
