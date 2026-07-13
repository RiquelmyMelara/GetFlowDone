# Setup

Two halves: getting the app running, then connecting the four third-party services.

---

## Part 1 — run the app

### Prerequisites

- Node 20+
- Docker (for Postgres)
- An Anthropic API key

### Steps

```bash
# 1. Start Postgres (host port 5433, so it won't collide with a local Postgres)
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npm run start:dev            # http://localhost:3001

# 3. Frontend, in a second terminal
cd frontend
npm install
npm run dev                  # http://localhost:3000
```

The frontend proxies API calls to the backend in dev (see `vite.config.js`), so you don't need `VITE_API_URL` locally and there's no CORS to configure.

### Environment (`backend/.env`)

| Variable | Required | What it's for |
|---|---|---|
| `DATABASE_URL` | yes | Postgres. The default matches `docker-compose.yml` (**port 5433**). |
| `JWT_SECRET` | yes | Signs login tokens. Any long random string: `openssl rand -hex 32` |
| `ENCRYPTION_KEY` | yes | Encrypts users' stored API keys. **Must be 64 hex characters** (32 bytes): `openssl rand -hex 32` |
| `ANTHROPIC_API_KEY` | yes | Powers the agent. This is a platform cost you absorb, not something users provide. |
| `ANTHROPIC_MODEL` | no | Defaults to `claude-opus-4-8`. |
| `SLACK_SIGNING_SECRET` | for approval mode | Verifies Slack button clicks. Without it, approval mode can't work. |
| `JWT_EXPIRES_IN` | no | Defaults to `7d`. |
| `PORT` | no | Defaults to `3001`. |
| `CORS_ORIGIN` | no | Comma-separated. Only matters when the frontend is served from a different origin (i.e. in production, not in dev). |

The app validates all of this at boot. If something is missing or malformed it refuses to start and tells you which variable — it will not start and then fail on the first webhook.

> ⚠️ **`ENCRYPTION_KEY` is not rotatable.** It's the key that unlocks every user's stored Stripe/PandaDoc/GHL/Slack credentials. If you change it, those credentials become unreadable and every user has to reconnect their integrations. Generate it once, back it up, and treat it like a database password.

### Production

```bash
cd backend
npx prisma migrate deploy    # apply migrations, don't generate new ones
npm run build
npm run start:prod
```

Set `CORS_ORIGIN` to wherever the frontend is served from, and build the frontend with `VITE_API_URL` pointing at the backend's public URL.

---

## Part 2 — connect the services

Each agency owner does this once, on the **Integrations** page. As the operator, you only need to set up the Slack *app* (below) — everything else is per-user.

### Stripe

The owner needs two values.

**API key** — Stripe Dashboard → Developers → API keys → Secret key.

**Webhook secret** — Stripe Dashboard → Developers → Webhooks → Add endpoint:

- **Endpoint URL:** `https://your-domain.com/webhook/<their userId>`
- **Events:** `payment_intent.succeeded` and `checkout.session.completed`

Then copy the **Signing secret** Stripe shows you (`whsec_...`) into the Integrations page.

The `userId` in that URL is how we know whose payment it is. It's in the login response and in the dashboard.

**Telling us which product was bought.** For `checkout.session.completed` we can read the product from the session's line items, so this usually just works. For `payment_intent.succeeded` there are no line items — set `metadata.product_id` on the payment intent to the Stripe product ID. If we can't identify the product, the payment is logged and the owner gets a Slack message saying so.

### PandaDoc

**API key** — PandaDoc → Settings → API & Integrations → create an API key.

**Template ID** — open the template; the ID is the UUID in the URL. This goes on the **Products** page, per product, as the contract template.

The template must have a recipient role named exactly **`Client`** — that's the role we assign the buyer to.

### GoHighLevel

**API key** and **Location ID** — GHL → Settings → Business Profile → API Key, and the location ID for the sub-account.

The location ID isn't a secret, so we store and display it in the clear. The API key is encrypted like everything else.

Per product, on the Products page, you can set:
- **Tag** — applied to the contact after it's created
- **Welcome email template ID** — the GHL email template to send

### Slack

Slack is two separate things, and it's easy to conflate them.

#### (a) The incoming webhook — per user, for notifications

The owner creates an incoming webhook in their own Slack workspace and pastes the URL into the Integrations page. This is what `slack_notify` and the approval message post to. It must be an `https://hooks.slack.com/...` URL.

#### (b) The Slack app — one, yours, for the approval buttons

Notifications work with just the webhook above. **Buttons do not.** A webhook can *post* a message with buttons, but Slack needs somewhere to *send the click*. That's a Slack app.

1. Create an app at <https://api.slack.com/apps>.
2. **Interactivity & Shortcuts** → turn it on → set the **Request URL** to:

   ```
   https://your-domain.com/webhook/slack/interactivity
   ```

3. **Basic Information → App Credentials → Signing Secret** → put it in `SLACK_SIGNING_SECRET` in `backend/.env`.
4. Install the app to the workspace.

We verify every click against that signing secret and reject anything older than five minutes, so a captured request can't be replayed.

**If `SLACK_SIGNING_SECRET` is unset, approval mode will strand runs.** The buttons will post, but the click has nowhere to go and the run sits at `AWAITING_APPROVAL` forever. Either set the secret or leave `approvalMode` off.

> **Local development:** Slack and Stripe both need to reach you over the public internet. Use a tunnel (`ngrok http 3001` or similar) and point the Stripe endpoint and the Slack request URL at the tunnel's URL.

---

## Part 3 — configure a product

On the **Products** page, the owner sees their live Stripe products. For each one they want to automate:

| Field | Effect |
|---|---|
| Contract template ID | PandaDoc template to send. Leave blank to skip the contract step. |
| GHL tag | Tag to apply to the new contact. Blank to skip tagging. |
| Welcome email template ID | GHL template to send. Blank to skip the email. |
| Approval mode | If on, payments wait for a Slack Yes/Skip instead of onboarding immediately. |

Blank fields are skipped, not failed — the agent is told which steps are configured and only runs those.

---

## Verifying it works

1. Register an account, connect Stripe and Slack on the Integrations page.
2. Configure one product on the Products page.
3. Trigger a test payment. In the Stripe dashboard, **Developers → Webhooks → your endpoint → Send test webhook**, or run a real test-mode checkout.
4. The **Dashboard** should show a new run. Watch its status move to `completed`, and expand it to see each step the agent took.

If a run shows `failed`, the step list tells you which tool failed and what the vendor said.
