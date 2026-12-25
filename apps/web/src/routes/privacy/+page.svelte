<script lang="ts">
	import '#lib/ui/prose.css';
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
			Until you close the tab: your talk with the merchant in The Talk-Down, and a limit you set
			just before connecting an AI.
		</li>
		<li>
			Which recordings you have seen, so that you get others next time. Clear your browser's data to
			remove this.
		</li>
		<li>That you connected an AI here, so the site can look for it on your next visit.</li>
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
		With AI Wallet, your words go from your browser to your provider. They don't pass through our
		server, and this site never sees the account's key or sign-in.
	</p>

	<h2>Against floods</h2>
	<p>
		To stop floods of requests, our server counts them for an hour, per network address and per
		connected AI account. The counts are only in its memory and are never stored.
	</p>

	<h2 id="self">Running it yourself</h2>
	<p>
		The code is open. On your own computer the site runs at 127.0.0.1, nothing passes through our
		server, and signing in with ChatGPT works directly.
	</p>

	<h2>Questions</h2>
	<p>
		Muhammad Irza Arifin made this site and runs it. Use the issue page of the source code to get in
		touch.
	</p>
</article>
