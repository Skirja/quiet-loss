<script lang="ts">
	import { onMount } from 'svelte';
	import DeleteShared from '#lib/blindstall/DeleteShared.svelte';
	import { BlindStall } from '#lib/blindstall/game.svelte.js';
	import '#lib/ui/prose.css';

	const game = new BlindStall();
	onMount(() => game.recall());
</script>

<svelte:head><title>Privacy · Quiet Loss</title></svelte:head>

<article class="paper prose">
	<h1>Privacy</h1>
	<p>
		There are no accounts on this site, no ads and no tracking. Here is everything that is kept, and
		where.
	</p>

	<h2>In your browser</h2>
	<ul>
		<li>Your place in The Blind Stall, until you close the tab.</li>
		<li>
			Until you close the tab: your talk with the merchant in The Talk-Down, your seat in a
			two-player room with its invite code and your limit, and a limit you set just before
			connecting an AI.
		</li>
		<li>
			A random ID, a deletion code, and which recordings you have seen. Clear your browser's data to
			remove them.
		</li>
		<li>That you accepted the terms for using an AI.</li>
		<li>
			If you sign in with OpenRouter or TensorPass, AI Connect keeps that key in this browser.
			Disconnect removes it here. You can delete the key itself in your account there.
		</li>
	</ul>

	<h2>If you connect an AI account to this site</h2>
	<p>
		Your key or sign-in is encrypted in a cookie in your browser that pages can't read. Our server
		opens it only to pass your request on. We don't store it and we don't log it. It stops working
		after 12 hours. Disconnect deletes it at once. A renewed sign-in stays in our server's memory
		for up to ten minutes, in case the reply with it gets lost.
	</p>
	<p>
		What you write goes to the AI provider you choose, under that provider's own rules. Our server's
		log keeps the time, provider, model, number of tokens and result of each request, never the
		words.
	</p>
	<p>
		For ChatGPT, one more encrypted cookie holds two IDs, so OpenAI recognises this copy of the
		site. It lasts 30 days.
	</p>
	<p>
		TensorPass's free answers, where they are offered, come from free providers, and some of those
		may train on what you type. To count free answers fairly, TensorPass computes a fingerprint of
		your device and reads your network address. Don't write anything private.
	</p>

	<h2>If you share your five answers</h2>
	<p>
		We store your answers, the time they took, the day, the version of the recordings and a random
		ID. No name, no email, no network address. As long as this browser remembers them, a button here
		and on the first and last screen of The Blind Stall deletes them.
	</p>
	<DeleteShared {game} />

	<h2>If you play with someone</h2>
	<p>
		A two-player room holds what both agents said, and which provider and model each of you uses.
		The other person sees both. It closes after two hours and is deleted about a day after that at
		the latest. Your limit stays in your browser unless you both choose to open it. Your browser
		sends it only after the other person has said yes too. Tiny "something changed" signals, without
		any words, stay at our database host for about three days.
	</p>

	<h2>Against floods</h2>
	<p>
		To stop floods of requests, we keep a scrambled code made from your network address and today's
		date, and one made from the AI account you connect. We can't turn them back, and we delete them
		within two days.
	</p>
	<p>Daily deletion can fail once in a while. The next one then catches up.</p>

	<h2 id="self">Running it yourself</h2>
	<p>
		The code is open. On your own computer the site runs at 127.0.0.1, nothing passes through our
		server, and signing in with ChatGPT works directly.
	</p>

	<h2>Questions</h2>
	<p>
		Muhammad Irza Arifin made this site and runs it. Use the issue page of the source code to get in
		touch or to ask for something to be deleted.
	</p>
</article>
