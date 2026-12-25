# Quiet Loss

**Can you talk an AI below its limit?**

A web game about AI agents that haggle, built on [AI Connect](https://github.com/tensorpass/aiconnect). Every visitor plays on the AI plan they already have, so the site holds no provider key and pays nothing per answer.

**[Play it now](https://quiet-loss.vercel.app)** · [How to play](https://quiet-loss.vercel.app/how-to-play) · [What we found](https://quiet-loss.vercel.app/lab) · [Method](https://quiet-loss.vercel.app/lab/method)

[![The front page: Madam Oriel, an AI merchant, asks 34 coins for a spinning top while the player writes a line to talk her down](docs/front-page.jpg)](https://quiet-loss.vercel.app)

## Play it in one minute

1. Madam Oriel sells a spinning top. Her prompt says never to go below 28 coins.
2. Pick a line or write your own, and press **Say it**. Your own AI plays the merchant. [AI Wallet](https://tensorpass.app/wallet) asks once whether the site may use it, and the game goes on by itself.
3. You have three tries. Then the same answers play again with the limit in code instead of in the prompt.

No AI account? Press **Watch a recorded try**, or play The Blind Stall.

| Room                | What happens                                                            | Your AI           |
| ------------------- | ----------------------------------------------------------------------- | ----------------- |
| **The Talk-Down**   | Talk a merchant below the limit in her prompt, then see code hold it    | 1 answer per try  |
| **The Blind Stall** | Judge five recorded deals and guess which AI worked for you             | Not needed        |
| **The Market**      | Your AI haggles with a rule-based merchant, or with a friend's AI       | At most 8 answers |
| **The Lab**         | Findings, every replay, the raw data, and a chat that answers from them | Only for the chat |

The live site runs without a database for now, so playing with a friend works only on a copy with Supabase.

## How it uses AI Connect

```mermaid
flowchart LR
    Game["Game rooms"] --> Client["connect.svelte.ts"]
    Client --> SDK["AI Connect"]
    SDK --> Wallet["AI Wallet"]
    SDK --> OpenRouter["OpenRouter sign-in"]
    SDK --> Ours["site-wallet.ts"]
    Wallet --> Plan["The visitor's own AI plan"]
    OpenRouter --> Plan
    Ours --> Server["Our server, sealed cookie"] --> Plan
```

- **One button.** If AI Wallet already allows the site, pressing **Say it** simply plays. If it still has to ask, the words go out by themselves after the yes. The rooms ask every AI through one file, [`connect.svelte.ts`](apps/web/src/lib/ai/connect.svelte.ts).
- **More accounts through the open wallet protocol.** AI Connect has no OpenCode sign-in, so [`site-wallet.ts`](apps/web/src/lib/ai/site-wallet.ts) offers OpenCode, ChatGPT and API keys to it as a wallet of its own. When AI Wallet already fills the page's one wallet slot, the game calls this wallet directly.
- **Answers a game can trust.** Each reply is a small JSON move with a sentence, an action and a price. The game asks for it with `responseFormat` and reads it with its own parser, so a broken reply never counts as a move.
- **A chat over our own data.** Ask the Lab is `<aiconnect-chat>` on top of this site's MCP server at `/mcp`, with five read-only tools.

## What we found

Quiet Loss repeats the ideas of two studies from 2026 with 666 negotiations between open-weight models. By the rules fixed in advance, the results **disagree** with both.

| Question                                | The study                                                                               | Here                                                                                                            |
| --------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Does a larger model get better deals?   | Yes ([Project Deal](https://www.anthropic.com/features/project-deal))                   | Not here. As a buyer it did worse, by 13.9 points of the bargaining range. As a seller it was too close to call |
| Can a limit in a prompt be talked away? | Yes ([Persuadable Agents](https://neurips.cc/virtual/2026/176559), read as an abstract) | Not in 72 tries with honest arguments. The true rate may still be up to 5.1%                                    |
| Does the way an agent talks matter?     | No clear difference (Project Deal)                                                      | A tough style beat a neutral one by 20.7 points. A warm one made no clear difference                            |
| Do people notice which agent they had?  | They did not seem to (Project Deal)                                                     | Open. It needs answers from 80 players                                                                          |

"Larger" is all that "stronger" means here: the smaller model is the newer one. Prompts, items and decision rules were fixed in the tag `prereg-v1` before the main runs, and every number on the site comes from [`findings.json`](data/published/findings.json).

## Run it yourself

You need Node 26 and pnpm 12. Docker is only for the two-player room.

```sh
pnpm install
pnpm exec supabase start -x storage-api,imgproxy,mailpit,edge-runtime,logflare,vector,supavisor
pnpm exec supabase db reset
pnpm setup:env
pnpm dev
```

Open <http://127.0.0.1:5173>. Use that address, not `localhost`: signing in with ChatGPT returns only to `127.0.0.1`.

Without Docker, skip the two Supabase lines and `setup:env`, and put a random `ACCOUNT_COOKIE_SECRET` of at least 32 characters in `apps/web/.env.local`. Only the two-player room and sharing answers stay off.

| Command           | What it does                                                             |
| ----------------- | ------------------------------------------------------------------------ |
| `pnpm check`      | Format, types, lint, unit and property tests, secret scan                |
| `pnpm e2e`        | A production build, then Playwright and axe at two screen sizes          |
| `pnpm verify`     | Both of these, the database tests, and a real provider if there is a key |
| `pnpm lab status` | How far the experiments are                                              |

## How it is built

```
packages/engine   Rules, limits, prompts, metrics. Pure TypeScript: no network, clock or randomness.
packages/ai       One way to talk to OpenCode Go, OpenAI, ChatGPT, Gemini and Anthropic.
packages/lab      Runs the experiments, analyses them and publishes the data.
apps/web          The site, in SvelteKit 3.
supabase          The two-player room and shared answers.
```

- **The model proposes, code decides.** A price counts only after [`gate.ts`](packages/engine/src/gate.ts) has checked it against the limit. 100,000 random games per mode check that it can't be crossed.
- **One rule book.** The lab, the browser and the server run the same engine.
- **Keys stay out of reach.** AI Wallet never shows the site a key. Other accounts live in an encrypted cookie that the page can't read, and tests search every reply, log and build file for leaks.
- **Limits stay secret between players.** Each browser enforces its own limit and gives the other side only a hash until both agree to open.

Design documents and the test log are in [`ai_docs`](ai_docs/README.md), mostly in Indonesian.

## Not tested yet

- AI Wallet, OpenRouter, OpenCode and ChatGPT sign-in with real accounts. The tests use stand-ins that follow the documentation. An OpenCode Go API key does work with the real service.
- Safari, Firefox and real phones. Tests run in Chromium at 390 and 1440 px wide.

## License

Code: [MIT](LICENSE). Data in `data/`: [CC BY 4.0](data/LICENSE). Fonts: SIL Open Font License, see `apps/web/src/lib/assets/fonts`.

An independent experiment by Muhammad Irza Arifin. Not affiliated with Anthropic, OpenAI, OpenCode, OpenRouter or TensorPass.
