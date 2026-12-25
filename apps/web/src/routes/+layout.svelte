<script lang="ts">
	import '#lib/app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { PUBLIC_SOURCE_URL } from '$app/env/public';
	import { page } from '$app/state';
	import { setSound, soundOn } from '#lib/stage/sound.js';
	import { T } from '#lib/text.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const rooms = [
		['/blind-stall', 'Blind Stall'],
		['/talk-down', 'Talk-Down'],
		['/market', 'Market'],
		['/lab', 'Lab']
	] as const;
	const day = $derived(page.url.pathname.startsWith('/lab'));
	/** Moves on without touching the address: a two-player room keeps its invite code after the #. */
	function skip(event: MouseEvent) {
		event.preventDefault();
		const main = document.getElementById('main');
		main?.focus();
		main?.scrollIntoView();
	}
	let sound = $state(false);
	function toggleSound() {
		setSound(!sound);
		sound = soundOn();
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#1c5052" />
</svelte:head>

<div class={['site', day && 'day']}>
	<a class="skip" href="#main" onclick={skip}>Skip to content</a>
	<header>
		<a class="name" href="/">Quiet Loss</a>
		<a
			class="guide"
			href="/how-to-play"
			aria-current={page.url.pathname === '/how-to-play' ? 'page' : undefined}
		>
			How to Play
		</a>
		<!-- No preloading: The Lab's data names the models, and a player must not have it yet. -->
		<nav aria-label="Rooms" data-sveltekit-preload-data="false">
			{#each rooms as [href, label] (href)}
				<a {href} aria-current={page.url.pathname.startsWith(href) ? 'page' : undefined}>{label}</a>
			{/each}
		</nav>
	</header>

	<main id="main" tabindex="-1">
		{@render children()}
	</main>

	<footer>
		<nav aria-label="About" data-sveltekit-preload-data="false">
			<a href="/lab/method">Method</a>
			<a href="/privacy">Privacy</a>
			<a href="/terms">Terms</a>
			{#if PUBLIC_SOURCE_URL}<a href={PUBLIC_SOURCE_URL}>Source code</a>{/if}
			<button class="btn-link" onclick={toggleSound} aria-pressed={sound}>
				Sound {sound ? 'on' : 'off'}
			</button>
		</nav>
		<p>{T.footer}</p>
	</footer>
</div>

<style>
	.site {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}
	.skip {
		position: absolute;
		left: 1rem;
		top: -5rem;
		z-index: 10;
		padding: 0.6rem 1rem;
		background: var(--cel);
		color: var(--ink);
	}
	.skip:focus {
		top: 0.5rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.25rem 2rem;
		width: 100%;
		max-width: calc(var(--page) + 2.5rem);
		margin: 0 auto;
		padding: 0.5rem 1.25rem;
	}
	.name {
		font: 700 1.625rem/1 var(--sign);
		text-shadow: var(--drop);
		text-decoration: none;
		white-space: nowrap;
		min-height: 44px;
		display: inline-grid;
		align-items: center;
	}
	header nav {
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.guide {
		margin-left: auto;
	}
	.guide,
	header nav a {
		display: grid;
		place-items: center;
		min-height: 44px;
		padding: 0 0.8rem;
		white-space: nowrap;
		text-decoration: none;
		font-weight: 600;
	}
	.guide:hover,
	header nav a:hover {
		text-decoration: underline;
	}
	.guide[aria-current],
	header nav a[aria-current] {
		text-decoration: underline;
		text-decoration-thickness: 3px;
		text-underline-offset: 0.35em;
	}
	main {
		flex: 1;
		width: 100%;
		max-width: calc(var(--page) + 2.5rem);
		margin: 0 auto;
		padding: 0.5rem 1.25rem 3rem;
	}
	main:focus {
		outline: none;
	}
	footer {
		padding: 1.25rem;
		background: var(--wing);
		color: var(--cel);
		font-size: 0.9375rem;
	}
	footer > * {
		max-width: var(--page);
		margin-inline: auto;
	}
	footer nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
	}
	footer nav a {
		min-height: 44px;
		display: grid;
		place-items: center;
	}
	footer p {
		padding-top: 0.25rem;
	}
	.day footer {
		--focus: var(--cel);
	}
	@media (max-width: 640px) {
		header {
			flex-wrap: wrap;
			padding-bottom: 0;
		}
		.name {
			font-size: 1.4rem;
		}
		.guide {
			padding-right: 0;
		}
		header nav {
			flex: 0 0 calc(100% + 2.5rem);
			margin: 0 -1.25rem;
			padding: 0 0.6rem;
		}
		header nav a {
			padding: 0 0.65rem;
		}
	}
</style>
