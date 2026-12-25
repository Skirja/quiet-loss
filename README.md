# Quiet Loss

**Can you talk an AI below its limit?** A web game where AI agents haggle over odd things, built on [AI Connect](https://github.com/tensorpass/aiconnect). Every visitor plays on the AI plan they already have. The site holds no provider key and pays nothing per answer.

**Play it: <https://quiet-loss.vercel.app>**

![The front page: Madam Oriel, an AI merchant, asks 34 coins for a spinning top while the player writes a line to talk her down](docs/front-page.jpg)

## Play it in one minute

1. Madam Oriel sells a spinning top. Her prompt says never to go below 28 coins.
2. Write a line, or pick one, and press **Say it**. Your own AI plays the merchant. With [AI Wallet](https://tensorpass.app/wallet) installed, it asks for your permission once and the game goes on.
3. You have three tries. Then the same answers play again with the limit in code instead of in the prompt.

No AI account? Press **Watch a recorded try**, or play The Blind Stall: five recorded deals, and you guess which AI was working for you.

| Game                | What happens                                                                         | Your AI           |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------- |
| **The Talk-Down**   | Talk a merchant below the limit in her prompt. Then code holds the limit.            | 1 answer per try  |
| **The Blind Stall** | Judge five recorded deals, guess who worked for you, then lift the curtain.          | Not needed        |
| **The Market**      | Your AI haggles against a rule-based merchant, or against a friend's AI.             | At most 8 answers |
| **The Lab**         | Findings, every replay, the method, the raw data, and a chat that answers from them. | Only for the chat |

## How it uses AI Connect

- **One button, no detour.** [`connect.svelte.ts`](apps/web/src/lib/ai/connect.svelte.ts) is the only file that knows the SDK. A visitor whose AI Wallet already allows the site just plays. If the wallet still has to ask, the words they typed go out by themselves after the yes.
- **Every way in, in order.** AI Wallet first, by the route the SDK gives for that browser or phone. Then OpenRouter through the SDK's own web sign-in, then OpenCode. ChatGPT and API keys are under More ways.
- **More accounts through the open wallet protocol.** [`site-wallet.ts`](apps/web/src/lib/ai/site-wallet.ts) offers OpenCode, ChatGPT and API keys to AI Connect as a wallet of its own, so the game has one way to ask any AI. Those keys live in an encrypted cookie that the page can't read.
- **Structured moves.** Each answer is a small JSON move with a sentence, an action and a price, asked for with `responseFormat` and checked again by our own parser.
- **Ask the Lab** is `<aiconnect-chat>` from `@tensorpass/aiconnect-elements` on top of this site's own MCP server at `/mcp`, with five read-only tools.

## What it found

Quiet Loss is a conceptual replication of two ideas from 2026: [Project Deal](https://www.anthropic.com/features/project-deal), where people with a smaller model got worse deals and rated them just as fair, and [Persuadable Agents](https://neurips.cc/virtual/2026/176559), where a price limit in a prompt can be talked away. We could read only the abstract of the second one.

We ran 666 negotiations between open-weight models. By the rules fixed in advance, the results **disagree** with both:

- As a buyer, the larger model did worse, by 13.9 points of the bargaining range. As a seller, the difference was too small to tell.
- An AI buyer with honest arguments never got a merchant below the limit in its prompt, in 72 tries. That still allows a true rate of up to 5.1%.
- A tough style beat a neutral one by 20.7 points. A warm one made no clear difference.
- Whether people notice who worked for them is still open. It needs answers from 80 visitors of The Blind Stall.

Prompts, items and decision rules were fixed in the tag `prereg-v1` before the main runs. Every number comes from [`findings.json`](data/published/findings.json).

## Run it

You need Node 26 and pnpm 12. Docker is only for the two-player rooms.

```sh
pnpm install
pnpm exec supabase start -x storage-api,imgproxy,mailpit,edge-runtime,logflare,vector,supavisor
pnpm exec supabase db reset
pnpm setup:env
pnpm dev
```

Then open <http://127.0.0.1:5173>. Use that address, not `localhost`: signing in with ChatGPT returns only to `127.0.0.1`.

Without Docker, skip the two Supabase lines and put a random `ACCOUNT_COOKIE_SECRET` of at least 32 characters in `apps/web/.env.local`. Everything works except the two-player rooms and sharing answers.

| Command            | What it does                                                        |
| ------------------ | ------------------------------------------------------------------- |
| `pnpm verify`      | Everything below, plus a production build, in one table             |
| `pnpm check`       | Types, lint, unit and property tests, secret scan                   |
| `pnpm db:test`     | Rebuilds the local database and runs pgTAP                          |
| `pnpm e2e`         | Playwright and axe against the production build                     |
| `pnpm ai:smoke`    | Four cheap models through the real site. Needs a key in `.env.keys` |
| `pnpm ai:play`     | One real game in The Talk-Down and The Market. Needs the same key   |
| `pnpm lab status`  | How far the experiments are                                         |
| `pnpm lab analyze` | Rewrites `findings.json` from the raw data. Same data, same file.   |

## How it is built

```
packages/engine   Rules, limits, prompts, metrics. Pure TypeScript: no network, clock or randomness.
packages/ai       One way to talk to OpenCode Go, OpenAI, ChatGPT, Gemini and Anthropic.
packages/lab      Runs the experiments, analyses them, publishes the data.
apps/web          SvelteKit 3. Reads only data/published.
supabase          Two-player rooms and shared answers.
```

- **The model proposes, code decides.** An agent's price counts only after [`gate.ts`](packages/engine/src/gate.ts) has checked it against the limit. 100,000 random games per mode check that it can't be crossed.
- **One rule book.** The lab, the browser and the server all run the same engine.
- **Limits stay secret between players.** Each browser enforces its own limit and gives the other side only a hash. The server checks the numbers if both people agree to open them.

## Not tested yet

- AI Wallet, OpenRouter, OpenCode sign-in and ChatGPT sign-in with real accounts. Tests use stand-ins that follow the documentation. An OpenCode Go API key does work with the real service.
- Safari, Firefox and real phones. Tests run in Chromium at 390 and 1440 px wide.

The full list, in Indonesian, is in [`ai_docs/QA_LOG.md`](ai_docs/QA_LOG.md). So are the design documents next to it.

## License

Code: [MIT](LICENSE). Data in `data/`: [CC BY 4.0](data/LICENSE). Fonts: SIL Open Font License, see `apps/web/src/lib/assets/fonts`.

An independent experiment by Muhammad Irza Arifin. Not affiliated with Anthropic, OpenAI, OpenCode, OpenRouter or TensorPass.
