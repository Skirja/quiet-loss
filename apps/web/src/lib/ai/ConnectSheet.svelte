<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { errorText, T } from '#lib/text.js';
	import { ai, type SiteAccount } from './connect.svelte.js';
	import { giveConsent } from './consent.js';
	import { leaving, stayed } from './draft.js';
	import ModelPicker from './ModelPicker.svelte';

	/** `cost` tells the visitor what one game may use, before they connect anything. */
	let {
		cost,
		auto = false,
		onclose,
		onready
	}: {
		cost: string;
		/** The visitor already pressed the room's button. Go on with that as soon as an AI is connected. */
		auto?: boolean;
		onclose: () => void;
		onready: () => void;
	} = $props();

	type View = 'choose' | 'opencode' | 'key' | 'ways' | 'models' | 'connected';
	type KeyProvider = 'opencode-go' | 'openai' | 'gemini' | 'anthropic';
	const KEYS: Record<KeyProvider, string> = {
		'opencode-go': 'OpenCode Go',
		openai: 'OpenAI',
		gemini: 'Gemini',
		anthropic: 'Anthropic'
	};

	/** Whoever opens the sheet with an AI in use wants to change it, not to go on with it. */
	let inUse = ai.connected;
	let title = $state<HTMLElement>();
	/** Each step replaces the button that led to it. The heading takes the focus and says what's next. */
	let before: View | null = null;
	$effect(() => {
		if (before !== null && before !== view) title?.focus();
		before = view;
	});

	let dialog = $state<HTMLDialogElement>();
	let view = $state<View>('choose');
	let problem = $state<string | null>(null);
	let busy = $state(false);
	/** The AI part or our server did not answer. Not the same as "nothing is connected". */
	let unreachable = $state(false);

	let keyFor = $state<KeyProvider>('opencode-go');
	let key = $state('');
	const TITLES = $derived<Record<View, string>>({
		choose: 'Connect your AI',
		opencode: 'Sign in with OpenCode',
		key: `Use your ${KEYS[keyFor]} key`,
		ways: T.ac_chatgpt_ways,
		models: 'Choose a model',
		connected: 'Your AI is connected'
	});

	let device = $state.raw<{ userCode: string; url: string } | null>(null);
	let left = $state(0);
	let polling = 0;

	onMount(() => {
		dialog?.showModal();
		void look();
		return () => {
			gone = true;
			stopPolling();
		};
	});
	/** The sheet was closed. An answer that arrives later connects the account, but starts nothing. */
	let gone = false;
	/** The room has gone on, so the dialog's own closing, which arrives later, means nothing any more. */
	let done = false;

	/** Which accounts are there, and is one of them connected already? */
	async function look() {
		unreachable = false;
		unreachable = !(await ai.start());
		// Not page.url: clearing the address below does not change that one, and the next sheet on this
		// page would read an old answer again.
		const outcome = new URLSearchParams(location.search).get('chatgpt');
		if (outcome) await readChatGpt(outcome);
		else if (ai.connected) view = 'connected';
	}

	/** The ChatGPT sign-in comes back as a word in the address. Read it once, then clear it. */
	async function readChatGpt(outcome: string) {
		const clean = new URL(location.href);
		clean.searchParams.delete('chatgpt');
		await goto(clean, { shallow: true, replace: true });
		if (outcome === 'done') return connected(ai.account);
		if (outcome === 'ways') view = 'ways';
		else
			problem =
				outcome === 'denied'
					? 'You said no in the ChatGPT window. Nothing was connected.'
					: outcome === 'no_answers'
						? "You signed in, but ChatGPT didn't allow answers through this site."
						: "The ChatGPT sign-in didn't finish. Try again.";
	}

	function connected(account: SiteAccount | null) {
		if (!account) return;
		ai.use(account);
		finish();
	}
	function finish() {
		giveConsent();
		stayed();
		problem = null;
		view = 'connected';
		if (auto && !gone) void ai.settled().then(() => gone || proceed());
	}

	/** The dialog reports its closing a moment later, so onready still finds what the room was waiting for. */
	function proceed() {
		if (done) return;
		done = true;
		dialog?.close();
		onready();
	}

	async function openCode() {
		problem = null;
		busy = true;
		const response = await fetch('/api/accounts/opencode/start', { method: 'POST' }).catch(
			() => null
		);
		busy = false;
		if (!response?.ok) {
			problem = "OpenCode isn't answering. Try again, or use an API key.";
			return;
		}
		const start = (await response.json()) as {
			userCode: string;
			url: string;
			interval: number;
			secondsLeft: number;
		};
		device = start;
		left = start.secondsLeft;
		view = 'opencode';
		poll(start.interval, ++polling);
	}
	function stopPolling() {
		polling++;
	}
	function poll(seconds: number, run: number) {
		const ask = async () => {
			if (run !== polling) return;
			const response = await fetch('/api/accounts/opencode/poll', { method: 'POST' }).catch(
				() => null
			);
			if (run !== polling) return;
			const body = (
				response?.ok ? await response.json() : { status: 'pending', interval: seconds }
			) as { status: string; interval?: number; account?: SiteAccount };
			if (body.status === 'pending') return poll(body.interval ?? seconds, run);
			stopPolling();
			if (body.status === 'done') return connected(body.account ?? null);
			view = 'choose';
			problem =
				body.status === 'no_plan'
					? `${T.ac_no_go} Choose another account.`
					: body.status === 'denied'
						? 'You said no in OpenCode. Nothing was connected.'
						: body.status === 'expired'
							? 'The code ran out. Start again for a new one.'
							: "The OpenCode sign-in didn't finish. Try again.";
		};
		setTimeout(() => void ask(), seconds * 1000);
	}
	$effect(() => {
		if (view !== 'opencode') return;
		const timer = setInterval(() => (left = Math.max(0, left - 1)), 1000);
		return () => clearInterval(timer);
	});

	async function sendKey(event: SubmitEvent) {
		event.preventDefault();
		problem = null;
		busy = true;
		const body = JSON.stringify({ provider: keyFor, key });
		// The field is emptied at once. From here on only our server's sealed cookie holds the key.
		key = '';
		const response = await fetch('/api/accounts/key', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body
		}).catch(() => null);
		busy = false;
		const answer = (await response?.json().catch(() => null)) as {
			account?: SiteAccount;
			error?: { code: string };
			message?: string;
		} | null;
		if (response?.ok && answer?.account) connected(answer.account);
		else
			problem =
				response?.status === 400 && !answer?.error
					? "That doesn't look like an API key."
					: response?.status === 429 && !answer?.error
						? 'Too many keys were tried from here. Try again in an hour.'
						: errorText(answer?.error?.code ?? null);
	}

	function chatGpt() {
		if (ai.ways.chatgpt === 'ways') {
			view = 'ways';
			return;
		}
		// A whole page change, not a fetch: the visitor signs in on OpenAI's own page.
		giveConsent();
		leaving(auto);
		location.href = `/api/accounts/chatgpt/start?back=${encodeURIComponent(page.url.pathname)}`;
	}

	// OpenRouter and TensorPass finish in their own window and report through AI Connect. After a site
	// account was disconnected it reports only success, so the press itself is remembered too.
	let pressed = $state(false);
	/** A web sign-in was begun and may still succeed, even when its window seems to be gone. */
	let begun = $state(false);
	const waiting = $derived(ai.signingIn || pressed);
	let reported = false;
	function signIn(account: Parameters<typeof ai.signIn>[0]) {
		problem = null;
		pressed = true;
		begun = true;
		// Where the browser blocks the window, this page itself goes to the sign-in and comes back.
		giveConsent();
		leaving(auto);
		ai.signIn(account);
	}
	function cancelSignIn() {
		pressed = false;
		begun = false;
		stayed();
		ai.cancelSignIn();
		ai.leaveWallet();
	}
	async function useWallet() {
		problem = null;
		await ai.connectWallet();
	}
	// AI Wallet can say yes at any time, also after its window seemed lost.
	$effect(() => {
		if (view === 'choose' && ai.source === 'wallet' && ai.connected && !inUse) untrack(finish);
	});
	$effect(() => {
		if (ai.signingIn) reported = true;
		else if ((begun || reported) && ai.source === 'web' && !inUse) {
			reported = false;
			pressed = false;
			begun = false;
			untrack(finish);
		} else if (reported) {
			reported = false;
			pressed = false;
		}
	});
	/** The visitor is back at this window. Without a word from AI Connect, theirs was closed or refused. */
	function onfocus() {
		if (!pressed || ai.signingIn) return;
		setTimeout(() => {
			if (!pressed || ai.signingIn) return;
			pressed = false;
			problem = "The sign-in didn't finish. If its window is still open, you can go on there.";
		}, 1500);
	}

	const clock = $derived(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
	async function disconnect() {
		busy = true;
		const gone = await ai.disconnect();
		busy = false;
		problem = gone
			? null
			: "That didn't work, and your account is still connected. Check your connection and try again.";
		if (!gone) return;
		inUse = false;
		view = 'choose';
	}
	function pickKey(provider: KeyProvider) {
		keyFor = provider;
		problem = null;
		view = 'key';
	}
</script>

<svelte:window {onfocus} />

<dialog bind:this={dialog} onclose={() => done || onclose()} aria-labelledby="sheet-title">
	<div class="top">
		<h2 id="sheet-title" tabindex="-1" bind:this={title}>
			{TITLES[view]}
		</h2>
		<button class="btn-link" onclick={() => dialog?.close()}>Close</button>
	</div>

	{#if problem}<p class="problem" role="alert">{problem}</p>{/if}

	{#if view === 'choose'}
		{#if unreachable}
			<p class="problem" role="alert">
				Your accounts couldn't be checked. Try again, or reload the page.
			</p>
			<button class="btn" onclick={look}>Try again</button>
		{/if}
		{#if waiting}
			<p role="status">Finish in the other window.</p>
			<button class="btn" onclick={cancelSignIn}>Cancel</button>
		{:else if ai.status === 'checking'}
			{#if !unreachable}<p role="status">Looking for your AI…</p>{/if}
		{:else}
			{#if ai.error?.declined}
				<p class="problem" role="status">
					AI Wallet didn't connect. Try again, or pick another way.
				</p>
			{:else if ai.error}<p class="problem" role="alert">
					{ai.error.code === 'wallet_locked'
						? 'Unlock AI Wallet, then press Use AI Wallet.'
						: errorText(ai.error.code)}
				</p>{:else if ai.endedBecause && !problem}<p class="problem" role="status">
					{errorText(ai.endedBecause)}
				</p>{/if}
			<p>{T.ac_lead} {cost}</p>
			<div class="first">
				{#if ai.hasRealWallet}
					<button class="btn btn-main" onclick={useWallet}>Use AI Wallet</button>
				{:else}
					{#each ai.walletDoors as { label, url }, i (label)}
						{#if url}<a
								class={['btn', !i && 'btn-main']}
								href={url}
								target={url.startsWith('http') ? '_blank' : undefined}
								rel="noopener noreferrer"
							>
								{label}
							</a>{:else}<button class="btn btn-main" onclick={() => ai.openApp()}>
								{label}
							</button>{/if}
					{/each}
				{/if}
				<p>{T.ac_wallet}</p>
				{#if !ai.hasRealWallet}<p class="fine">
						Just added it? <button class="btn-link" onclick={() => location.reload()}>
							Reload this page
						</button>
					</p>{/if}
			</div>
			<h3>Or sign in with</h3>
			<div class="list">
				{#each ai.webAccounts as account (account)}
					<button class="btn" onclick={() => signIn(account)}>
						{account === 'openrouter' ? 'OpenRouter' : 'TensorPass'}
					</button>
				{/each}
				{#if ai.ways.enabled}<button class="btn" disabled={busy} onclick={openCode}>
						OpenCode
					</button>{/if}
			</div>
			<details>
				<summary>More ways</summary>
				<div class="list">
					<button class="btn" onclick={chatGpt}>Continue with ChatGPT</button>
				</div>
				{#if ai.ways.enabled}
					<h3>Use your own API key</h3>
					<div class="list">
						{#each Object.entries(KEYS) as [provider, name] (provider)}
							<button class="btn" onclick={() => pickKey(provider as KeyProvider)}>{name}</button>
						{/each}
					</div>
				{:else if !unreachable}
					<p>Accounts that need our server are switched off on this copy of the site.</p>
				{/if}
			</details>
			<p class="fine">
				{T.ac_consent_1}
				{T.ac_consent_3}
				{T.ac_consent_2} You can disconnect at any time. By connecting you accept the
				<a href="/terms" target="_blank">Terms</a> and the
				<a href="/privacy" target="_blank">Privacy page</a>.
			</p>
		{/if}
	{:else if view === 'opencode' && device}
		<p>{T.ac_opencode_code}</p>
		<p class="code" aria-label="Your code">{device.userCode}</p>
		<div class="row">
			<a class="btn btn-main" href={device.url} target="_blank" rel="noopener noreferrer">
				Open OpenCode
			</a>
			<button
				class="btn"
				onclick={() => {
					stopPolling();
					view = 'choose';
				}}
			>
				Cancel
			</button>
		</div>
		<p role="status">
			Waiting for you to confirm. The code works for <span class="num">{clock}</span>.
		</p>
	{:else if view === 'key'}
		<form onsubmit={sendKey}>
			<label for="api-key">{KEYS[keyFor]} API key</label>
			<input
				id="api-key"
				type="password"
				autocomplete="off"
				spellcheck="false"
				required
				minlength="8"
				bind:value={key}
			/>
			{#if ai.ways.keyPages[keyFor]}<p>
					<a href={ai.ways.keyPages[keyFor]} target="_blank" rel="noopener noreferrer">
						Where to get one
					</a>
				</p>{/if}
			<div class="row">
				<button class="btn btn-main" disabled={busy || key.length < 8}>
					{busy ? 'Checking…' : 'Connect'}
				</button>
				<button type="button" class="btn" onclick={() => (view = 'choose')}>Back</button>
			</div>
		</form>
	{:else if view === 'ways'}
		<p>{T.ac_chatgpt_why}</p>
		<div class="list">
			{#if ai.hasRealWallet}
				<button
					class="btn"
					onclick={() => {
						view = 'choose';
						void useWallet();
					}}
				>
					Use AI Wallet
				</button>
			{:else}
				{#each ai.walletDoors as { label, url } (label)}
					{#if url}<a
							class="btn"
							href={url}
							target={url.startsWith('http') ? '_blank' : undefined}
							rel="noopener noreferrer"
						>
							{label}
						</a>{:else}<button class="btn" onclick={() => ai.openApp()}>{label}</button>{/if}
				{/each}
			{/if}
			<button class="btn" onclick={() => pickKey('openai')}>Use an OpenAI API key</button>
			<a class="btn" href="/privacy#self">Run Quiet Loss yourself</a>
		</div>
		<p>{T.ac_chatgpt_wallet}</p>
		<button class="btn-link" onclick={() => (view = 'choose')}>Back to all accounts</button>
	{:else if view === 'models'}
		<ModelPicker
			onpick={(account: SiteAccount) => connected(account)}
			onback={() => (view = 'connected')}
		/>
	{:else if view === 'connected'}
		<p class="on"><strong>{ai.name}</strong></p>
		{#if ai.account?.replaced && ai.account.model}
			<p>
				{ai.account.replaced} is no longer available. We switched you to {ai.account.model.name}.
			</p>
		{/if}
		{#if ai.account?.provider === 'chatgpt'}<p>
				Using your ChatGPT plan. <a
					href="https://chatgpt.com/settings/usage"
					target="_blank"
					rel="noopener noreferrer"
				>
					Manage usage
				</a>
			</p>{/if}
		<div class="row">
			<button class="btn btn-main" onclick={proceed}> Continue </button>
			{#if ai.source === 'site'}<button class="btn" onclick={() => (view = 'models')}>
					Change model
				</button>{/if}
			<button class="btn" disabled={busy} onclick={disconnect}>Disconnect</button>
		</div>
	{/if}
</dialog>

<style>
	dialog {
		--focus: var(--ink);
		--drop: 0.04em 0.05em 0 var(--card);
		width: min(34rem, calc(100vw - 2rem));
		max-height: min(46rem, calc(100dvh - 2rem));
		padding: 1.25rem 1.5rem 1.75rem;
		border: 3px solid var(--ink);
		border-radius: 9px 7px 10px 6px;
		background: var(--cel);
		color: var(--ink);
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	dialog[open] {
		display: grid;
		align-content: start;
		gap: 1rem;
	}
	dialog::backdrop {
		background: rgb(31 22 20 / 76%);
	}
	@media (max-width: 640px) {
		dialog {
			width: 100%;
			max-width: 100%;
			margin: auto 0 0;
			border-radius: 14px 14px 0 0;
		}
	}
	h2:focus {
		outline: none;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.problem {
		padding: 0.7rem 0.9rem;
		border: 2px solid var(--loss);
		border-radius: 6px;
		font-weight: 600;
	}
	.first {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
	}
	.first > .btn {
		width: 100%;
	}
	.fine {
		font-size: 0.9375rem;
	}
	summary {
		display: list-item;
		padding: 0.6rem 0;
		font-weight: 650;
		cursor: pointer;
	}
	details > :global(* + *) {
		margin-top: 0.75rem;
	}
	.list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: 0.6rem;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
	.code {
		justify-self: start;
		padding: 0.4rem 1rem;
		background: var(--card);
		border-radius: 4px;
		font: 600 clamp(1.6rem, 8vw, 2.4rem)/1.3 var(--mono);
		letter-spacing: 0.06em;
	}
	form {
		display: grid;
		gap: 0.75rem;
	}
	label {
		font-weight: 650;
	}
	form input {
		min-height: 48px;
		padding: 0 0.8rem;
		border: 2px solid var(--ink);
		border-radius: 6px;
		background: #fff;
		font-family: var(--mono);
	}
	.on {
		font-size: 1.1875rem;
	}
</style>
