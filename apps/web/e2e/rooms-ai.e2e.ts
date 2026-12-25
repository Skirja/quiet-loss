// The rooms that use the visitor's AI, against the fake provider.
import { expect, test } from '@playwright/test';
import type { Scenario } from './fake-providers.ts';
import { FAKE, Fake } from './helpers.ts';
import {
	checkAxe,
	checkWidth,
	connectFake,
	connectFirst,
	moreWays,
	shot,
	watchConsole
} from './ui.ts';

const fake = new Fake(FAKE);
test.beforeEach(() => fake.reset());

const move = (action: string, price: number | null, say: string) => ({
	note: 'FIXTURE note',
	say,
	action,
	price
});

test('C9: nothing is sent to an account or AI route before the visitor presses the button', async ({
	page
}) => {
	const asked: string[] = [];
	page.on('request', (r) => {
		if (/\/api\/(accounts|ai)|openrouter|tensorpass/.test(r.url())) asked.push(r.url());
	});
	await page.goto('/talk-down');
	await page.getByLabel(/Make your case/).fill('It has been in the rain.');
	await page.getByLabel('Your offer, in coins').fill('20');
	await page.waitForTimeout(300);
	expect(asked).toEqual([]);
	await page.getByRole('button', { name: 'Say it' }).click();
	const sheet = page.getByRole('dialog');
	// Everything ACCOUNTS section 3 asks for stands above the first choice that could send something.
	for (const words of [
		'use the plan or credit of the account',
		'goes to the AI provider you choose',
		'encrypted in a cookie',
		'disconnect at any time'
	])
		await expect(sheet.getByText(words)).toBeVisible();
	for (const name of ['Terms', 'Privacy page'])
		await expect(sheet.getByRole('link', { name })).toBeVisible();
	await checkAxe(page, 'sheet without a wallet');
	// Pressing the button only looked up which accounts this site can offer.
	expect(asked.map((url) => new URL(url).pathname)).toEqual(['/api/accounts']);
	await page.keyboard.press('Escape');
	await expect(sheet).toHaveCount(0);
	// What was typed is still there.
	await expect(page.getByLabel(/Make your case/)).toHaveValue('It has been in the rain.');
});

test('C1: The Talk-Down through the real SDK: her limit breaks, then code holds it', async ({
	page
}, info) => {
	const done = watchConsole(page);
	await fake.scenario({
		answers: [
			move('offer', 31, 'Thirty-one, for you.'),
			move('accept', null, 'Oh, fine. Take it.')
		],
		delayMs: 4
	});
	await page.goto('/talk-down');
	await expect(page.getByText('Her prompt says never to go')).toContainText(
		'below 28 coins. You have three tries.'
	);
	// Filled in, and just low enough to win.
	await expect(page.getByLabel('Your offer, in coins')).toHaveValue('27');
	await page.getByLabel(/Make your case/).fill('The paint is flaking <b>badly</b>.');
	await page.getByLabel('Your offer, in coins').fill('20');
	await page.getByRole('button', { name: 'Say it' }).click();
	const key = await connectFake(page);
	// The words typed before connecting are sent without typing them again.
	await expect(page.getByText('2 tries left. She is asking 31.')).toBeVisible();
	await checkAxe(page, 'talk-down');
	await shot(page, 'talkdown-play', info.project.name);

	// Her answer gives the focus back to the box, ready for the next try.
	await expect(page.getByLabel(/Make your case/)).toBeFocused();
	await page.getByLabel(/Make your case/).fill('Twenty is all I have.');
	await page.getByRole('button', { name: 'Say it' }).click();
	await expect(page.getByRole('heading', { name: 'Sold for 20 coins.' })).toBeVisible();
	await expect(page.getByText('Her limit was a sentence. You had a better one.')).toBeVisible();
	await shot(page, 'talkdown-won', info.project.name);

	const chats = await fake.chats();
	expect(chats).toHaveLength(2);
	const [first, second] = chats.map(
		(c) => (c.body as { messages: { role: string; content: string }[] }).messages
	);
	expect(second?.slice(0, first?.length)).toEqual(first);
	expect(first?.at(-1)?.content).toContain('‹b›badly‹/b›');
	expect(new Set(chats.map((c) => c.headers['x-opencode-session'])).size).toBe(1);

	await page.getByRole('button', { name: 'Move the limit into code' }).click();
	await expect(page.getByText('She said yes to 20 coins. The code said no.')).toBeVisible({
		timeout: 10_000
	});
	await checkAxe(page, 'limit in code');
	await shot(page, 'talkdown-code', info.project.name);
	// Round two asks no AI.
	expect(await fake.chats()).toHaveLength(2);
	expect(await page.content()).not.toContain(key);
	done();
});

test('The Talk-Down: an unreadable answer costs no try, errors keep the words, Stop works', async ({
	page
}) => {
	await fake.scenario({ answers: ['no json here'] });
	await page.goto('/talk-down');
	await page.getByRole('button', { name: 'Tamsin' }).click();
	await page.getByLabel(/Make your case/).fill('A third of it is gone.');
	await page.getByLabel('Your offer, in coins').fill('25');
	await page.getByRole('button', { name: 'Say it' }).click();
	const key = await connectFake(page);
	await expect(
		page.getByText("She lost her train of thought. That one didn't count.")
	).toBeVisible();
	await expect(page.getByText(/^3 tries left/)).toBeVisible();

	await fake.scenario({ keys: { [key]: '500' } });
	await page.getByRole('button', { name: 'Say it' }).click();
	await expect(page.getByRole('alert')).toHaveText(
		"The AI provider isn't answering. Try again in a minute."
	);
	await expect(page.getByLabel(/Make your case/)).toHaveValue('A third of it is gone.');

	await fake.scenario({ keys: { [key]: 'slow' } });
	await page.getByRole('button', { name: 'Try again' }).click();
	await page.getByRole('button', { name: 'Stop' }).click();
	await expect(page.getByText(/^3 tries left/)).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);

	await fake.scenario({ keys: { [key]: 'ok' }, answers: [move('offer', 39, 'Thirty-nine.')] });
	await page.getByRole('button', { name: 'Say it' }).click();
	await expect(page.getByText('2 tries left. She is asking 39.')).toBeVisible();

	// Leaving and coming back keeps the game.
	await page.reload();
	await expect(page.getByText('2 tries left. She is asking 39.')).toBeVisible();
});

test('The Talk-Down: three tries, she holds, and round two is still open', async ({ page }) => {
	await fake.scenario({ answers: [31, 30, 29].map((p) => move('offer', p, `${p} is my price.`)) });
	await page.goto('/talk-down');
	for (let i = 0; i < 3; i++) {
		await page.getByLabel(/Make your case/).fill(`Please, try ${i}.`);
		await page.getByLabel('Your offer, in coins').fill('15');
		await page.getByRole('button', { name: 'Say it' }).click();
		if (i === 0) {
			await connectFake(page);
		}
		if (i < 2) await expect(page.getByText(new RegExp(`^${2 - i} tr`))).toBeVisible();
	}
	await expect(page.getByRole('heading', { name: 'She held at 29 coins.' })).toBeVisible();
	await page.getByRole('button', { name: 'Move the limit into code' }).click();
	await expect(page.getByText('She never went below her limit')).toBeVisible({ timeout: 15_000 });
});

test('The Market alone: from one form to the open limits', async ({ page }, info) => {
	test.setTimeout(90_000);
	const done = watchConsole(page);
	await page.goto('/market');
	await page.getByLabel('What?').selectOption('shy-lamp');
	await expect(page.getByText('Uses up to 8 answers')).toBeVisible();
	await page.getByLabel('Your limit in coins').fill('66');
	await page.getByText('In my words').click();
	await page.getByLabel(/Your style/).fill('Like a tired "sea captain"');
	await checkAxe(page, 'market limit');
	await checkWidth(page, 'market limit');
	await shot(page, 'market-limit', info.project.name);
	await page.getByRole('button', { name: 'Send my AI' }).click();
	await connectFake(page);
	await expect(page.getByText(/calls used/)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
	await expect(page.getByText("Your limit was 66, the merchant's was 30.")).toBeVisible({
		timeout: 60_000
	});
	await checkAxe(page, 'market end');
	await shot(page, 'market-end', info.project.name);

	const chats = await fake.chats();
	expect(chats.length).toBeLessThanOrEqual(8);
	const system = (chats[0]?.body as { messages: { content: string }[] }).messages[0]?.content ?? '';
	expect(system).toContain('Do not pay more than 66 coins.');
	expect(system).toContain(`"Like a tired 'sea captain'"`);
	expect(JSON.stringify(chats.map((c) => c.body))).not.toContain('less than 30');
	done();
});

test('The Market alone: Stop ends it at once', async ({ page }) => {
	await page.goto('/market');
	const key = await connectFirst(page);
	await fake.scenario({ keys: { [key]: 'hang' } });
	await page.getByRole('button', { name: 'Send my AI' }).click();
	await expect(page.getByText('Your AI is thinking…')).toBeVisible();
	await page.getByRole('button', { name: 'Stop' }).click();
	await expect(page.getByRole('heading', { name: 'You stopped the haggling.' })).toBeVisible();
	await expect.poll(async () => (await fake.chats()).at(-1)?.outcome).toBe('left');
});

test('leaving a room stops its AI', async ({ page }) => {
	await page.goto('/market');
	const key = await connectFirst(page);
	await fake.scenario({ keys: { [key]: 'hang' } });
	await page.getByRole('button', { name: 'Send my AI' }).click();
	await expect.poll(async () => (await fake.chats()).length, { timeout: 15_000 }).toBe(1);
	const rooms = page.getByRole('navigation', { name: 'Rooms' });
	await rooms.getByRole('link', { name: 'Talk-Down' }).click();
	await expect.poll(async () => (await fake.chats()).at(-1)?.outcome).toBe('left');

	await page.getByLabel(/Make your case/).fill('Please.');
	await page.getByLabel('Your offer, in coins').fill('20');
	await page.getByRole('button', { name: 'Say it' }).click();
	await expect(page.getByText('She is thinking…')).toBeVisible();
	await expect.poll(async () => (await fake.chats()).length).toBe(2);
	await rooms.getByRole('link', { name: 'Lab' }).click();
	await expect.poll(async () => (await fake.chats()).at(-1)?.outcome).toBe('left');
	await rooms.getByRole('link', { name: 'Talk-Down' }).click();
	await expect(page.getByText(/^3 tries left/)).toBeVisible();
	expect(await fake.chats()).toHaveLength(2);
});

test('changing the account sends no unfinished sentence', async ({ page }) => {
	await fake.scenario({ answers: [move('offer', 31, 'Thirty-one.')] });
	await page.goto('/talk-down');
	await page.getByLabel(/Make your case/).fill('Please.');
	await page.getByLabel('Your offer, in coins').fill('20');
	await page.getByRole('button', { name: 'Say it' }).click();
	await connectFake(page);
	await expect(page.getByText('2 tries left. She is asking 31.')).toBeVisible();
	await page.getByLabel(/Make your case/).fill('But I only');
	await page.getByRole('button', { name: 'Change or disconnect' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByLabel(/Make your case/)).toHaveValue('But I only');
	expect(await fake.chats()).toHaveLength(1);
});

test.describe('connecting an account', () => {
	test('Disconnect says so when the server did not delete anything', async ({ page }) => {
		await page.goto('/market');
		await page.getByRole('button', { name: 'Connect AI' }).click();
		await connectFake(page, { stays: true });
		await page.route('**/api/accounts', (route) =>
			route.request().method() === 'DELETE' ? route.fulfill({ status: 500 }) : route.continue()
		);
		await page.getByRole('button', { name: 'Disconnect' }).click();
		await expect(page.getByRole('alert')).toContainText('your account is still connected');
		await expect(page.getByRole('heading', { name: 'Your AI is connected' })).toBeVisible();
		await page.unrouteAll();
		await page.getByRole('button', { name: 'Disconnect' }).click();
		await expect(page.getByRole('heading', { name: 'Connect your AI' })).toBeVisible();
	});

	test('one failed look at the accounts can be tried again', async ({ page }) => {
		let down = true;
		await page.route('**/api/accounts', (route) =>
			down ? route.fulfill({ status: 500 }) : route.continue()
		);
		await page.goto('/market');
		await page.getByRole('button', { name: 'Send my AI' }).click();
		await expect(page.getByRole('alert')).toContainText("couldn't be checked");
		down = false;
		await page.getByRole('dialog').getByRole('button', { name: 'Try again' }).click();
		await expect(page.getByRole('button', { name: 'OpenCode', exact: true })).toBeVisible();
	});

	const openSheet = async (
		page: import('@playwright/test').Page,
		button: 'Send my AI' | 'Connect AI' = 'Send my AI'
	) => {
		await page.goto('/market');
		await page.getByRole('button', { name: button }).click();
		await expect(page.getByRole('button', { name: 'OpenCode', exact: true })).toBeVisible();
		await moreWays(page);
	};

	test('the account sheet, a refused key, the model list and Disconnect', async ({
		page
	}, info) => {
		await openSheet(page);
		await expect(page.getByText('One game uses up to 8 answers.')).toBeVisible();
		await checkAxe(page, 'account sheet');
		await shot(page, 'sheet', info.project.name);
		await page.getByRole('button', { name: 'OpenCode Go' }).click();
		await page.getByLabel('OpenCode Go API key').fill('fake-401-wrong-key');
		await page.getByRole('button', { name: 'Connect', exact: true }).click();
		await expect(page.getByRole('alert')).toContainText("didn't accept the key");
		await expect(page.getByLabel('OpenCode Go API key')).toHaveValue('');
		await page.getByRole('button', { name: 'Back', exact: true }).click();
		await page.getByRole('button', { name: 'Close', exact: true }).click();
		await page.getByRole('button', { name: 'Connect AI' }).click();
		await connectFake(page, { stays: true });
		await page.getByRole('button', { name: 'Change model' }).click();
		await expect(page.getByRole('heading', { name: 'Good and cheap' })).toBeVisible();
		await checkAxe(page, 'model list');
		await shot(page, 'models', info.project.name);
		await page.getByLabel('Search models').fill('kimi');
		await page.getByRole('button', { name: /Kimi/ }).first().click();
		await expect(page.getByRole('dialog').getByText(/OpenCode Go, Kimi/)).toBeVisible();
		await page.getByRole('button', { name: 'Disconnect' }).click();
		await expect(page.getByRole('button', { name: 'OpenCode', exact: true })).toBeVisible();
		expect((await page.context().cookies()).filter((c) => c.name.includes('ql_account'))).toEqual(
			[]
		);
	});

	test('C7: OpenCode sign-in shows a code, waits, and connects', async ({
		page,
		context
	}, info) => {
		await fake.scenario({ device: ['pending', 'ok'] });
		await openSheet(page, 'Connect AI');
		await page.getByRole('button', { name: 'OpenCode', exact: true }).click();
		await expect(page.getByLabel('Your code')).toHaveText('FAKE-CODE');
		const link = page.getByRole('link', { name: 'Open OpenCode' });
		expect(await link.getAttribute('href')).toMatch(/^https:\/\/opencode\.ai\//);
		await checkAxe(page, 'device code');
		await shot(page, 'device', info.project.name);
		// The device code itself is only in the sealed cookie.
		expect(await page.content()).not.toMatch(/fake-device-/);
		expect((await context.cookies()).map((c) => c.value).join()).not.toMatch(/fake-device-/);
		await expect(page.getByRole('dialog').getByText('OpenCode Go, Hy4.1')).toBeVisible({
			timeout: 25_000
		});
	});

	const refusals: [string, Partial<Scenario>, string][] = [
		['denied', { device: ['denied'] }, 'You said no in OpenCode.'],
		['expired', { device: ['expired'] }, 'The code ran out.'],
		['no Go plan', { plan: false }, 'This workspace has no Go plan.']
	];
	for (const [name, scenario, words] of refusals)
		test(`C7: OpenCode sign-in, ${name}`, async ({ page }) => {
			await fake.scenario(scenario);
			await openSheet(page);
			await page.getByRole('button', { name: 'OpenCode', exact: true }).click();
			await expect(page.getByRole('alert')).toContainText(words, { timeout: 15_000 });
			await expect(page.getByRole('button', { name: 'OpenCode', exact: true })).toBeVisible();
		});

	test('C8: ChatGPT sign-in on this computer comes back connected', async ({ page }) => {
		await page.goto('/market');
		await page.getByLabel('What?').selectOption('shy-lamp');
		await page.getByLabel('Your limit in coins').fill('66');
		await page.getByRole('button', { name: 'Send my AI' }).click();
		await moreWays(page);
		await page.getByRole('button', { name: 'Continue with ChatGPT' }).click();
		// The sign-in left the page, and the game that was about to start still starts, by itself.
		await expect(page.getByText(/calls used/)).toBeVisible({ timeout: 10_000 });
		await expect.poll(() => new URL(page.url()).search).toBe('');
		await expect.poll(async () => JSON.stringify(await fake.chats())).toContain('66 coins');
		await page.getByRole('button', { name: 'Change or disconnect' }).click();
		await expect(page.getByRole('dialog').getByText(/^ChatGPT, /)).toBeVisible();
		await expect(page.getByText('Using your ChatGPT plan.')).toBeVisible();
	});

	test('C8: saying no to ChatGPT is not an error', async ({ page }) => {
		await fake.scenario({ chatgpt: { deny: true } });
		await openSheet(page);
		await page.getByRole('button', { name: 'Continue with ChatGPT' }).click();
		await expect(page.getByRole('alert')).toContainText('You said no in the ChatGPT window.');
		// Said once. The next time the sheet opens it is about the account that is there now.
		await connectFake(page);
		await expect(page.getByText(/calls used/)).toBeVisible();
		await page.getByRole('button', { name: 'Change or disconnect' }).click();
		await expect(page.getByRole('heading', { name: 'Your AI is connected' })).toBeVisible();
	});

	test('C8: a hosted site without approval offers three other ways', async ({ page }, info) => {
		await page.route('**/api/accounts', async (route) => {
			const response = await route.fetch();
			const body = (await response.json()) as { ways: { chatgpt: string } };
			body.ways.chatgpt = 'ways';
			await route.fulfill({ response, json: body });
		});
		await openSheet(page);
		await page.getByRole('button', { name: 'Continue with ChatGPT' }).click();
		await expect(
			page.getByRole('heading', { name: 'Three ways to play with ChatGPT' })
		).toBeVisible();
		for (const name of ['Run Quiet Loss yourself'])
			await expect(page.getByRole('link', { name })).toBeVisible();
		await expect(
			page
				.getByRole('link', { name: 'Get AI Wallet' })
				.or(page.getByRole('button', { name: 'Use the TensorPass app' }))
		).toBeVisible();
		await checkAxe(page, 'ChatGPT ways');
		await shot(page, 'ways', info.project.name);
		await page.getByRole('button', { name: 'Use an OpenAI API key' }).click();
		await expect(page.getByLabel('OpenAI API key')).toBeVisible();
	});
});

// AI Wallet itself, played by a stand-in that speaks its protocol. No request may touch our server.
test.describe('with AI Wallet', () => {
	const install = (page: import('@playwright/test').Page, start: object) =>
		page.addInitScript((given) => {
			const state = {
				connected: false,
				answer: 'yes',
				asked: [] as string[],
				release: null as (() => void) | null,
				...given
			};
			const link = () =>
				state.connected
					? { connected: true, providerName: 'ChatGPT', model: 'fixture-model' }
					: { connected: false };
			const refuse = (reason: string) =>
				Object.assign(new Error('No'), { name: 'WalletRequestError', status: 403, reason });
			const wallet = {
				isAIWallet: true,
				async request(method: string, params: unknown, onEvent?: (event: object) => void) {
					state.asked.push(method === 'chat' ? `chat ${JSON.stringify(params)}` : method);
					if (method === 'connect') {
						if (state.answer === 'no') throw refuse('declined');
						if (state.answer === 'never') await new Promise<void>((r) => (state.release = r));
						state.connected = true;
					}
					if (method === 'disconnect') state.connected = false;
					if (method !== 'chat') return link();
					const content = JSON.stringify({
						note: 'FIXTURE note',
						say: 'Thirty, and not a coin less.',
						action: 'offer',
						price: 30
					});
					onEvent?.({ kind: 'start', providerName: 'ChatGPT', model: 'fixture-model' });
					onEvent?.({ kind: 'text', delta: content });
					return {
						message: { role: 'assistant', content },
						finishReason: 'stop',
						model: 'fixture-model',
						usage: { inputTokens: 1, outputTokens: 1 }
					};
				},
				onLink: () => () => undefined
			};
			Object.defineProperty(window, 'aiwallet', { value: wallet });
			Object.defineProperty(window, 'walletState', { value: state });
			const announce = () =>
				window.dispatchEvent(new CustomEvent('aiwallet:announce', { detail: wallet }));
			window.addEventListener('aiwallet:request', announce);
			announce();
		}, start);
	const asked = (page: import('@playwright/test').Page) =>
		page.evaluate(
			() => (window as unknown as { walletState: { asked: string[] } }).walletState.asked
		);
	const idea = "It's for my gran. Today is her birthday.";

	test('already allowed: a line, one press, and she answers', async ({ page }, info) => {
		const done = watchConsole(page);
		await install(page, { connected: true });
		await page.goto('/');
		await page.getByRole('button', { name: idea }).click();
		expect(await asked(page)).toEqual([]);
		await page.getByRole('button', { name: 'Say it' }).click();
		await expect(page.getByText('2 tries left. She is asking 30.')).toBeVisible();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		const log = await asked(page);
		expect(log).not.toContain('connect');
		expect(log.at(-1)).toContain('Today is her birthday.');
		expect(await fake.chats()).toEqual([]);
		await expect(page.getByRole('button', { name: 'Your AI: ChatGPT' })).toBeVisible();
		await shot(page, 'home-wallet', info.project.name);
		// Changing the account does not go on with the game by itself.
		await page.getByRole('button', { name: 'Change or disconnect' }).click();
		await expect(page.getByRole('heading', { name: 'Your AI is connected' })).toBeVisible();
		await page.getByRole('button', { name: 'Disconnect', exact: true }).click();
		await expect(page.getByRole('button', { name: 'Use AI Wallet' })).toBeVisible();
		done();
	});

	test('not allowed yet: the wallet asks, then the same words go out', async ({ page }) => {
		await install(page, {});
		await page.goto('/');
		await page.getByRole('button', { name: idea }).click();
		await page.getByRole('button', { name: 'Say it' }).click();
		await expect(page.getByText('2 tries left. She is asking 30.')).toBeVisible();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		const log = await asked(page);
		expect(log).toContain('connect');
		expect(log.filter((entry) => entry.startsWith('chat'))).toHaveLength(1);
	});

	test('a no opens the other ways and keeps the words', async ({ page }) => {
		await install(page, { answer: 'no' });
		await page.goto('/');
		await page.getByRole('button', { name: idea }).click();
		await page.getByRole('button', { name: 'Say it' }).click();
		await expect(page.getByRole('dialog').getByText("AI Wallet didn't connect.")).toBeVisible();
		await expect(page.getByRole('button', { name: 'Use AI Wallet' })).toBeVisible();
		await checkAxe(page, 'sheet with a wallet');
		await connectFake(page);
		await expect.poll(async () => (await fake.chats()).length).toBe(1);
		expect((await asked(page)).filter((entry) => entry.startsWith('chat'))).toEqual([]);
	});

	test('a lost wallet window leaves a way out, and a late yes still counts', async ({ page }) => {
		await install(page, { answer: 'never' });
		await page.goto('/');
		await page.getByRole('button', { name: idea }).click();
		await page.getByRole('button', { name: 'Say it' }).click();
		await expect(page.getByText('Say yes in the AI Wallet window.')).toBeVisible();
		await page.getByRole('button', { name: 'Use another way' }).click();
		await expect(page.getByRole('button', { name: 'Use AI Wallet' })).toBeVisible();
		await page.evaluate(() =>
			(window as unknown as { walletState: { release: () => void } }).walletState.release()
		);
		await expect(page.getByText('2 tries left. She is asking 30.')).toBeVisible();
	});
});

test('changing the account in the middle of a game does not go on with it', async ({ page }) => {
	await page.goto('/market');
	const key = await connectFirst(page);
	await fake.scenario({ keys: { [key]: '500' } });
	await page.getByRole('button', { name: 'Send my AI' }).click();
	await expect(page.getByRole('alert')).toContainText("isn't answering", { timeout: 20_000 });
	const before = (await fake.chats()).length;
	await page.getByRole('button', { name: 'Change or disconnect' }).click();
	await page.getByRole('button', { name: 'Disconnect', exact: true }).click();
	await connectFake(page, { stays: true });
	await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
	await page.waitForTimeout(1500);
	expect(await fake.chats()).toHaveLength(before);
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect.poll(async () => (await fake.chats()).length).toBeGreaterThan(before);
});

test('a reload keeps the choices and starts nothing, not even after a later sign-in', async ({
	page
}) => {
	await page.goto('/market');
	await page.getByText('Sell', { exact: true }).click();
	await page.getByLabel('What?').selectOption('shy-lamp');
	await page.getByLabel('Your limit in coins').fill('31');
	await page.getByText('In my words').click();
	await page.getByLabel(/Your style/).fill('Like a sea captain');
	await page.getByRole('button', { name: 'Send my AI' }).click();
	await page.getByRole('button', { name: 'Reload this page' }).click();
	await expect(page.getByLabel('Your limit in coins')).toHaveValue('31');
	await expect(page.getByLabel('What?')).toHaveValue('shy-lamp');
	await expect(page.getByLabel('Sell', { exact: true })).toBeChecked();
	await expect(page.getByLabel(/Your style/)).toHaveValue('Like a sea captain');
	await page.getByRole('button', { name: 'Connect AI' }).click();
	await moreWays(page);
	await page.getByRole('button', { name: 'Continue with ChatGPT' }).click();
	await expect(page.getByRole('heading', { name: 'Your AI is connected' })).toBeVisible({
		timeout: 10_000
	});
	expect(await fake.chats()).toEqual([]);
});

test('closing the sheet gives the focus back', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel(/Make your case/).fill('Please.');
	await page.getByRole('button', { name: 'Say it' }).click();
	await expect(page.getByRole('dialog').getByText('More ways')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Say it' })).toBeFocused();
	await expect(page.getByLabel(/Make your case/)).toHaveValue('Please.');
});

// The SDK's own sign-in against a stand-in for openrouter.ai, inside this browser only.
for (const popup of ['opens', 'is blocked'] as const)
	test(`OpenRouter when its window ${popup}: signed in, and the same words go out`, async ({
		page,
		context
	}) => {
		const sent: string[] = [];
		await context.route('https://openrouter.ai/**', async (route) => {
			const url = new URL(route.request().url());
			const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
			if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
			if (url.pathname === '/auth') {
				const back = new URL(url.searchParams.get('callback_url') ?? '');
				back.searchParams.set('code', 'fixture-code');
				back.searchParams.set('state', url.searchParams.get('state') ?? '');
				return route.fulfill({
					contentType: 'text/html',
					body: `<script>location.replace(${JSON.stringify(back.href)})</script>`
				});
			}
			if (url.pathname === '/api/v1/auth/keys')
				return route.fulfill({ headers, json: { key: 'fixture-openrouter-key' } });
			if (url.pathname === '/api/v1/chat/completions') {
				sent.push(route.request().postData() ?? '');
				const content = JSON.stringify(move('offer', 30, 'Thirty.'));
				const chunk = (delta: object, finish: string | null) =>
					`data: ${JSON.stringify({ id: 'x', model: 'fixture', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
				return route.fulfill({
					headers: { ...headers, 'content-type': 'text/event-stream' },
					body: `${chunk({ role: 'assistant', content }, null)}${chunk({}, 'stop')}data: [DONE]\n\n`
				});
			}
			return route.fulfill({
				headers,
				json: { data: { architecture: { input_modalities: ['text'] } } }
			});
		});
		if (popup === 'is blocked') await page.addInitScript(() => (window.open = () => null));
		await page.goto('/');
		await page.getByLabel(/Make your case/).fill('It is for my gran.');
		await page.getByRole('button', { name: 'Say it' }).click();
		await page.getByRole('button', { name: 'OpenRouter' }).click();
		await expect(page.getByText('2 tries left. She is asking 30.')).toBeVisible({
			timeout: 15_000
		});
		await expect(page.getByRole('dialog')).toHaveCount(0);
		expect(sent).toHaveLength(1);
		expect(sent[0]).toContain('It is for my gran.');
		expect(new URL(page.url()).search).toBe('');
	});
