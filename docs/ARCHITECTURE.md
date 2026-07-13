# Architecture

How GetFlowDone works, end to end.

## The one-paragraph version

An agency owner connects their Stripe, PandaDoc, GoHighLevel, and Slack accounts, then configures what should happen when someone buys each of their Stripe products. When a client pays, Stripe calls our webhook. We record the payment, then hand the job to a Claude agent, which calls the connected services one at a time — send the contract, create the CRM contact, tag it, send the welcome email, tell the owner on Slack. Every tool call the agent makes is written to an onboarding log the owner can read on the dashboard.

---

## The pieces

```
                          ┌──────────────────────────────────┐
   Stripe ──payment──────▶│  StripeController                │
                          │  /webhook/:userId                │
                          └───────────────┬──────────────────┘
                                          │ verify signature, record payment
                                          ▼
                          ┌──────────────────────────────────┐
                          │  OnboardingService               │
                          │  owns the run + its log          │
                          └───────────────┬──────────────────┘
                                          │
                                          ▼
                          ┌──────────────────────────────────┐
                          │  OrchestratorService             │
                          │  the Claude tool-use loop        │
                          └───────────────┬──────────────────┘
                                          │ asks for a tool by name
                                          ▼
                          ┌──────────────────────────────────┐
                          │  ToolRegistry                    │
                          │  name ──▶ AgentTool provider     │
                          └───────────────┬──────────────────┘
                    ┌─────────────────────┼─────────────────────┐
                    ▼                     ▼                     ▼
               PandaDoc              GoHighLevel              Slack
             (send contract)      (contact, tag, email)     (notify)
```

Everything above runs in one long-lived Node process. There is no queue and no scheduler.

---

## Module map

| Module | Responsibility |
|---|---|
| `AuthModule` | Register / log in. Issues JWTs; `JwtAuthGuard` protects every dashboard route. |
| `VaultModule` | Encrypts and decrypts each user's third-party credentials (AES-256-GCM). |
| `IntegrationsModule` | Stores those credentials, and hands the decrypted set to whoever needs it. |
| `ProductsModule` | Lists the user's live Stripe products and stores the onboarding config for each. |
| `ToolsModule` | The agent's capabilities. One provider per tool, collected by `ToolRegistry`. |
| `AgentModule` | The Claude tool-use loop (`OrchestratorService`) and the owner-facing `/agent/chat`. |
| `OnboardingModule` | Runs a sequence and records what happened. Reads the history back for the dashboard. |
| `WebhooksModule` | The two inbound endpoints: Stripe payments and Slack button clicks. |

---

## Flow 1 — a client pays

1. **Stripe calls `POST /webhook/:userId`.** The `userId` in the path is how we know whose account this payment belongs to; it's the URL the owner pastes into their Stripe dashboard.

2. **We verify the signature.** Stripe signs the exact bytes it sent, so the controller reads `req.rawBody`, not the parsed JSON — a re-serialized body would not verify. The signing secret is that user's own `stripeWebhookSecret`, decrypted from the vault. An unverifiable request is rejected before anything else happens.

3. **We work out who paid and for what.** Stripe sends two different event shapes and the client details live in different places in each:

   - `checkout.session.completed` — the email and name are on the session. The product usually isn't, so if it's absent from metadata we fetch the session's line items to find it.
   - `payment_intent.succeeded` — there's only a customer ID, so we fetch the customer to get their email and name.

4. **We create the onboarding log.** There's a unique key on `(userId, stripePaymentId)`. Stripe retries deliveries it thinks failed, and this is what stops a retry from onboarding the same client twice — a duplicate delivery finds the existing run and returns it.

5. **Then one of three things happens:**

   - **No config for that product** → we Slack the owner ("someone paid but you haven't set this product up") and mark the run failed.
   - **Approval mode is on** → we post Yes/Skip buttons to Slack and park the run at `AWAITING_APPROVAL`. See flow 2.
   - **Otherwise** → we start the agent.

6. **The agent runs in the background and we return 200 immediately.** This matters: a run makes several LLM calls and several vendor calls and can take a minute, which is far longer than Stripe will wait. A slow response is a *failed* delivery to Stripe, and a failed delivery gets retried — so holding the connection open would have caused exactly the duplicate onboarding we're trying to avoid.

## Flow 2 — approval mode

Some agencies don't want onboarding to fire automatically. Setting `approvalMode` on a product means a payment posts a Slack message with **Yes, onboard** / **Skip** buttons instead of running.

Each button carries the onboarding log's ID as its `value`. When the owner clicks:

1. Slack posts to `POST /webhook/slack/interactivity`.
2. We verify Slack's signature — HMAC-SHA256 over `v0:{timestamp}:{raw body}`, using the app's signing secret. Requests older than five minutes are rejected, so a captured click can't be replayed later.
3. We look the run up by the ID in the button, and check it's still awaiting approval. If it isn't — the owner double-clicked, or is clicking an old message — we say so and do nothing.
4. **Yes** starts the agent in the background (Slack times the interaction out after 3 seconds, so we acknowledge first). **Skip** marks the run skipped.

## Flow 3 — the owner asks a question

`POST /agent/chat` runs the *same* agent with the *same* tools, just with a conversation instead of an onboarding brief. That's why "Did John sign the contract?" works: the agent has `pandadoc_check_status` available and will call it.

---

## The agent loop

`OrchestratorService.loop()` is the core. Each iteration:

1. Send the conversation to Claude, along with every tool's schema.
2. Append whatever Claude produced back onto the conversation — **verbatim**. Thinking blocks and tool-use blocks must survive the round trip unmodified or the API rejects the next request.
3. If Claude asked for tools, run them all, then send *all* the results back in a single user turn.
4. Repeat.

The loop exits only when Claude stops asking for tools. This ordering is load-bearing: results are always returned to the model before the loop can terminate. (A `pause_turn` is not an exit — it means "I'm not done, ask me again", so we do.)

There is a ceiling of `MAX_TURNS` (15). The onboarding sequence is five steps, so a run that gets that far is looping rather than working, and is cut off rather than billed indefinitely.

Every tool call becomes a row in `onboarding_steps`, whether it succeeded or failed.

### Tools

A tool is a class implementing `AgentTool`:

```ts
interface AgentTool {
  readonly definition: Anthropic.Tool;   // the schema Claude sees
  execute(input, keys): Promise<unknown>;
}
```

`ToolRegistry` collects every tool provider and indexes them by `definition.name` — the same name Claude sends back on a tool-use block. **To add a capability, write a class and list it in `ToolsModule`.** There is no dispatcher to edit and no switch statement to extend.

A tool that throws does not crash the run. `ToolRegistry.execute()` catches it and returns an error result, which goes back to Claude as `is_error: true` — so the model can react (tell the owner, try something else) instead of the whole sequence dying. A tool whose credential isn't connected throws `MissingCredentialError`, which reads as "connect this on the Integrations page" rather than as a vendor outage.

---

## Credentials

Each user's third-party keys are stored in the `integrations` table, encrypted with AES-256-GCM under the server's `ENCRYPTION_KEY`. They're decrypted only when a tool call needs them.

- The ciphertext layout is `[12-byte IV][16-byte tag][ciphertext]`, base64. The IV is random per encryption, so saving the same key twice produces different ciphertext — that's intended.
- `ghlLocationId` is deliberately **not** encrypted. It's an account identifier, not a secret, and the dashboard shows it in full.
- `GET /integrations` returns masked values (`sk_t••••MNOP`). Plaintext is never sent to the browser.
- Decryption failures are treated as *missing* credentials, not as errors. If `ENCRYPTION_KEY` is rotated, the agent reports "not configured" instead of 500ing every webhook.

**Rotating `ENCRYPTION_KEY` makes every stored credential unreadable.** There is no re-encryption path; users would have to reconnect their integrations.

---

## Data model

```
User ─┬─ Integration      (1:1, encrypted credentials)
      ├─ Product[]        (one per Stripe product, holds the onboarding config)
      └─ OnboardingLog[] ─── OnboardingStep[]
```

`OnboardingStep` is a real table. Each tool call the agent makes is a row, so a run's history is queryable rather than being a JSON blob you have to parse to count.

Statuses a run moves through:

| Status | Meaning |
|---|---|
| `PENDING` | Payment recorded, nothing decided yet |
| `AWAITING_APPROVAL` | Buttons are sitting in Slack, waiting on the owner |
| `RUNNING` | The agent is working |
| `COMPLETED` | Every step succeeded |
| `FAILED` | A step failed, or no config existed, or the agent itself errored |
| `SKIPPED` | The owner clicked Skip |

The API lowercases these on the way out, because the dashboard keys its status colours off the lowercase strings.

---

## Conventions worth knowing

- **Errors come back as `{ "error": "..." }`.** Nest's default shape puts the useful text in `message` and the status name in `error`, which would surface to users as the literal string "Bad Request". `HttpExceptionFilter` reshapes it. Unhandled exceptions are logged server-side and returned as a generic message — internals aren't leaked to the browser.
- **Stripe clients are built per request,** never cached at module level. Keys are per-user, and a shared client would let one agency's calls go out under another agency's credentials.
- **Partial saves merge.** Both `POST /integrations` and `POST /products/config` write only the fields present in the request. Saving one field cannot blank the others.
- **Environment is validated at boot.** A missing `ANTHROPIC_API_KEY` or a malformed `ENCRYPTION_KEY` fails startup, rather than failing on the first webhook at 3am.
