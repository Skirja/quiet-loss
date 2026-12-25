<script lang="ts">
	import TalkDown from '#lib/talkdown/TalkDown.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>The Talk-Down · Quiet Loss</title>
	<meta
		name="description"
		content="Her limit is a line in her prompt. Talk her under it in three tries."
	/>
</svelte:head>

<TalkDown {data} />
