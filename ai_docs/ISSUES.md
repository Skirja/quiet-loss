# ISSUES

Behaviour of other people's software that we ran into, with a way to see it again. Nothing here has been reported anywhere. The owner decides whether to send it.

## 1. MCP TypeScript SDK 1.32.3: a batch that cancels its own call never gets an answer

**Package:** `@modelcontextprotocol/sdk`, `WebStandardStreamableHTTPServerTransport` with `sessionIdGenerator: undefined` and `enableJsonResponse: true`.

**What happens:** one POST whose body is a JSON-RPC batch with a `tools/call` and a `notifications/cancelled` for the same id. The server drops the answer to the cancelled call, and `transport.handleRequest()` never resolves. The HTTP request stays open until the platform kills it.

**See it again:**

```json
[
  { "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": { "name": "any_tool", "arguments": {} } },
  { "jsonrpc": "2.0", "method": "notifications/cancelled", "params": { "requestId": 1 } }
]
```

**Expected:** the request ends, for example with 202 or an empty batch.

**What we do:** our route refuses batches with 400 (the protocol versions we serve have none) and gives up after 10 seconds. Test: `MCP: a batch that cancels its own call is refused` in `apps/web/e2e/lab.e2e.ts`.

## 2. AI Connect 0.1.27: no place for a conversation id

**Package:** `@tensorpass/aiconnect`.

**What happens:** `ChatRequest` and `WalletChatParams` have no field that says which conversation a request belongs to. A wallet that talks to a provider which routes or caches by conversation (OpenCode Go refuses requests without `x-opencode-session`) has to guess.

**What we do:** `walletSession` passes the `messages` array on by reference, so `site-wallet.ts` keeps a `WeakMap` from that array to our id. This works in 0.1.27 but is not a promise. An optional `conversation?: string` that the SDK passes through would solve it.

**Checked again on 25 December 2026:** `WalletChatParams` on `main` still has no such field.

## 3. AI Connect Elements 0.1.27: two style elements without a nonce

**Package:** `@tensorpass/aiconnect-elements`.

**What happens:** `<aiconnect-chat>` adds two `<style>` elements from JavaScript. Under a policy with `style-src 'self'` the browser blocks them and the chat has no styles.

**What we do:** the hashes of exactly this version are in `CHAT_STYLES` in `apps/web/vite.config.ts`, so the package version is pinned. Constructable style sheets (`adoptedStyleSheets`) or a `nonce` attribute would avoid it.

**Already reported by somebody else:** [tensorpass/aiconnect#645](https://github.com/tensorpass/aiconnect/issues/645), closed as not planned. Nothing to send.

## 4. AI Connect 0.1.27: a wallet that arrives early hides the free answers

**Package:** `@tensorpass/aiconnect`.

**What happens:** as soon as any wallet announces itself, `state` never becomes `noWallet`, even when that wallet is not connected. `state.free`, sign-in errors and `activeKey` then never show up. A page that offers its own wallet next to the built-in accounts loses them.

**What we do:** our wallet announces itself only after an account is connected. After Disconnect, free answers come back only when the page is loaded again. We read this in the source and saw the account sheet behave accordingly; the free answers themselves were not tested, because we have no site key. This site has since switched free answers off, so the point only matters to others who bring their own wallet.

**Checked again on 25 December 2026:** on `main`, `walletArrived` still sets `walletMissing` to false for good.
