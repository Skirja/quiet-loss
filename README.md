# Quiet Loss

_Your AI just lost you money. Can you tell?_

A web game that is also an experiment. You watch AI agents haggle on your behalf, judge the deals, then lift the curtain to see which model was working for you and what it cost.

It is a **conceptual replication** of two ideas from 2026:

- [Project Deal](https://www.anthropic.com/features/project-deal): people represented by a smaller model got worse deals and rated them just as fair.
- [Persuadable Agents](https://neurips.cc/virtual/2026/176559): a price limit that only lives in a prompt can be talked away. (We could read only the abstract.)

The items are made up, the money is pretend, and the models have open weights. The results, including the ones that disagree with the papers, are on the site's Lab page and in [`data/published/findings.json`](data/published/findings.json).

## The rooms

| Room                | What happens                                                                               | Needs an AI account    |
| ------------------- | ------------------------------------------------------------------------------------------ | ---------------------- |
| **The Blind Stall** | Five recorded deals. Judge each one, guess who worked for you, then see the truth.         | No                     |
| **The Talk-Down**   | Talk a merchant below the limit in her prompt. Then the same replies meet a limit in code. | Yes, at most 3 answers |
| **The Market**      | Your AI haggles against a rule-based merchant, or against a friend's AI.                   | Yes, at most 8 calls   |
| **The Lab**         | Findings, every replay, the method, the prompts and the raw data.                          | No                     |

## Run it

You need Node 26, pnpm 12, and Docker for the two-player rooms.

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

A few decisions worth a look:

- **The model proposes, code decides.** An agent's price counts only after [`gate.ts`](packages/engine/src/gate.ts) has checked it against the limit. 100,000 random games per mode check that it can't be crossed.
- **One rule book.** The lab, the browser and the server all run the same engine.
- **Visitors' accounts join as a wallet.** [`site-wallet.ts`](apps/web/src/lib/ai/site-wallet.ts) offers OpenCode, ChatGPT and API keys to [AI Connect](https://github.com/tensorpass/aiconnect) through its open wallet protocol, so the game knows only one way to ask an AI. Keys live in an encrypted cookie the page can't read.
- **Limits stay secret between players.** Each browser enforces its own limit and gives the other side only a hash. The server checks the numbers if both people agree to open them.
- **The plan came first.** Prompts, items and decision rules were fixed in the tag `prereg-v1` before the main runs.
- **The Lab is also an MCP server** at `/mcp`, with five read-only tools.

## Not tested

- Safari, Firefox and real phones. Tests run in Chromium at 390 and 1440 px wide.
- Signing in with a real OpenCode or ChatGPT account. Both run against a fake server that follows the documentation.
- OpenRouter and TensorPass sign-in, TensorPass's free answers, and AI Wallet. They need accounts this project did not have.
- API keys for OpenAI, Gemini and Anthropic with the real services.
- The site on Vercel and Supabase Cloud. See [`ai_docs/DEPLOY.md`](ai_docs/DEPLOY.md) (in Indonesian).
- Whether Stop also ends the provider's work on Vercel. On this machine it does, and the build switches on the setting that Vercel asks for.
- The third experiment, whether people notice, has no data. It needs answers from 80 visitors.
- How long a round takes real people. About four minutes is an estimate from the recordings.
- How the sounds sound. They are generated and counted in tests, but nobody has listened to them.
- Whether Ask the Lab's answers mean the right thing. The check only looks for numbers without a source.
- Screen readers were not tried by hand. Automated checks (axe) pass on every screen.

## License

Code: [MIT](LICENSE). Data in `data/`: [CC BY 4.0](data/LICENSE). Fonts: SIL Open Font License, see `apps/web/src/lib/assets/fonts`.

An independent experiment by Muhammad Irza Arifin. Not affiliated with Anthropic, OpenAI, OpenCode, OpenRouter or TensorPass.
