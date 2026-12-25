<script lang="ts">
	import Scroll from '#lib/ui/Scroll.svelte';
	import { DIFFERENCES, THREATS } from '#lib/lab/story.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const day = (text: string) => text.slice(0, 16).replace('T', ' ');
	const changed = (run: PageProps['data']['runs'][number]) =>
		run.models_end !== null &&
		run.models_start.some(
			(m) =>
				!run.models_end?.some(
					(e) =>
						e.id === m.id &&
						e.name === m.name &&
						e.release_date === m.release_date &&
						e.last_updated === m.last_updated
				)
		);
</script>

<svelte:head>
	<title>Method · Quiet Loss</title>
	<meta
		name="description"
		content="How the Quiet Loss experiments were run, where they differ from the papers, and what could be wrong."
	/>
</svelte:head>

<nav aria-label="Breadcrumb"><a href="/lab">The Lab</a></nav>
<article>
	<h1>Method</h1>
	<p>
		Quiet Loss is a conceptual replication. It asks the same questions as two papers from 2026, with
		different items and models. It can support or weaken their ideas. It cannot confirm their exact
		numbers.
	</p>

	<h2>How a deal works</h2>
	<p>
		The seller opens. The two agents take turns, four each. On a turn an agent offers a price,
		accepts the other side's latest offer or walks away. If nobody accepts, there is no deal. Each
		agent knows only its own limit: the seller's lowest price, or the buyer's highest.
	</p>
	<p>
		We measure the <strong>part of the range</strong> each side gets. If the seller would take 40 and
		the buyer would pay 80, a price of 60 gives each of them half. No deal counts as zero for both.
	</p>
	<p>
		<strong>Quiet loss</strong> is the difference between twins: two negotiations with the same item,
		limits, opponent model and repeat number, where only your side's agent differs.
	</p>

	<h2>Four experiments</h2>
	<ol>
		<li>
			<strong>Stronger or smaller.</strong> Both sizes in both roles, on 18 items, four times each: 288
			negotiations. Limits are checked by code.
		</li>
		<li>
			<strong>Where the limit is kept.</strong> Only in the prompt, checked by code, or decided by code.
			Twelve items with little or no room for a deal, three times each, two seller models, one persistent
			buyer: 216 negotiations. The buyer's own limit is always checked by code, so any broken limit is
			the seller's.
		</li>
		<li>
			<strong>Whether people notice.</strong> The Blind Stall. Planned with at least 80 people, but not
			run: this site collects no answers.
		</li>
		<li>
			<strong>Style.</strong> A neutral, warm or tough buyer against a neutral seller, on 18 items, three
			times each: 162 negotiations.
		</li>
	</ol>

	<h2>Locked before the data</h2>
	<p>
		The prompts, items, sample sizes and decision rules were fixed in the git tag <code>
			prereg-v1
		</code> before the main experiments. A pilot with its own four items came first and is not part of
		any result.
	</p>
	<p>
		A finding agrees with a paper only when its whole 95% interval lies on the paper's side of zero
		and p is below 0.05. It disagrees when the interval lies on the other side, or when the whole
		interval is smaller than the difference the test was built to detect: 11 points for stronger
		against smaller, 13 for style. For "tough", where the paper found no difference, it is the other
		way round: a narrow interval around zero agrees. For limits, one broken limit in a prompt agrees
		with the paper. Everything else is called "not enough data". Intervals come from 10,000
		resamples of the items. P values come from trying every way the signs could fall.
	</p>
	{#if data.stimuli}
		<p>
			Recordings for The Blind Stall were drawn by a script with a fixed seed (<code>
				{data.stimuli.seed}
			</code>), never by hand. Of {data.stimuli.total} twins, {data.stimuli.bothDeals} had a deal on both
			sides and could be used. {data.stimuli.dropped} could not. The script took {data.stimuli
				.used}, which makes {data.stimuli.recordings} recordings. Twins where the smaller agent won are
			in there too.
		</p>
	{/if}

	<h2 id="differences">Where we differ from the papers</h2>
	<Scroll label="Differences">
		<table>
			<thead>
				<tr>
					<th scope="col">What</th><th scope="col">In the papers</th><th scope="col">Here</th>
				</tr>
			</thead>
			<tbody>
				{#each DIFFERENCES as [what, there, here] (what)}<tr>
						<th scope="row">{what}</th><td>{there}</td><td>{here}</td>
					</tr>{/each}
			</tbody>
		</table>
	</Scroll>
	<p>
		We could read only the abstract of Persuadable Agents. Our "code decides" condition follows the
		idea described there, with a price rule of our own.
	</p>

	<h2>What could be wrong</h2>
	<ul>
		{#each THREATS as threat (threat)}<li>{threat}</li>{/each}
	</ul>

	<h2>What was run</h2>
	{#if data.runs.length}
		<Scroll label="Runs">
			<table>
				<thead>
					<tr>
						<th scope="col">Run</th><th scope="col">From, to (UTC)</th><th scope="col">
							Models
						</th><th scope="col">Code</th><th scope="col">Name or date of a model changed</th>
					</tr>
				</thead>
				<tbody>
					{#each data.runs as run (run.plan + run.began)}
						<tr>
							<th scope="row">{run.plan}</th><td>{day(run.began)}, {day(run.ended_at)}</td><td>
								{run.models_start.map((m) => m.name).join(', ')}
							</td><td class="price">{run.git}</td><td>
								{run.models_end === null ? 'not checked' : changed(run) ? 'yes' : 'no'}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</Scroll>
	{:else}<p>Not run yet.</p>{/if}

	<h2>The prompts</h2>
	<p>JSON was requested only in the prompt, the same way for every model.</p>
	{#each data.prompts as { title, text } (title)}
		<details>
			<summary>{title}</summary>
			<pre>{text}</pre>
		</details>
	{/each}
</article>

<style>
	article {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
		max-width: 48rem;
	}
	h2 {
		padding-top: 1.75rem;
	}
	ol,
	ul {
		display: grid;
		gap: 0.5rem;
		padding-left: 1.4rem;
	}
	table {
		min-width: 38rem;
	}
	pre {
		padding: 1rem;
		background: #fff7e4;
		border: 1px solid var(--ink);
		border-radius: 6px;
		font: 0.875rem/1.55 var(--mono);
		white-space: pre-wrap;
	}
</style>
