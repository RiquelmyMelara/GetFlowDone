# GetFlowDone

AI-powered client onboarding automation for digital agencies.

When a client pays on Stripe, an AI agent runs the onboarding for you: it sends their contract (PandaDoc), creates and tags their CRM contact (GoHighLevel), sends a welcome email, and tells you about it on Slack. Every step is logged. You can also just ask it things — *"did John sign the contract yet?"* — and it will go and check.

## Stack

- **Backend** — NestJS 11 (TypeScript)
- **Database** — PostgreSQL via Prisma
- **Frontend** — React 19 + Vite
- **Auth** — JWT + bcrypt
- **Agent** — Claude `claude-opus-4-8` via the Anthropic SDK

## Quick start

```bash
docker compose up -d                          # Postgres

cd backend
cp .env.example .env                          # fill in ANTHROPIC_API_KEY + generated secrets
npm install && npx prisma migrate dev
npm run start:dev                             # http://localhost:3001

cd ../frontend
npm install && npm run dev                    # http://localhost:3000
```

You need an `ENCRYPTION_KEY` (`openssl rand -hex 32`) and an `ANTHROPIC_API_KEY` before it will boot — it validates its environment on startup rather than failing on the first webhook.

**→ [Full setup guide](docs/SETUP.md)** — environment variables, and how to connect Stripe, PandaDoc, GoHighLevel, and Slack.

**→ [Architecture](docs/ARCHITECTURE.md)** — how the webhook, the agent loop, and the tools fit together.

## How it works, briefly

```
Stripe payment ──▶ POST /webhook/:userId ──▶ Claude agent (tool-use loop)
                     (signature verified)              │
                      ┌────────────────────────────────┼────────────────────┐
                      ▼                                ▼                    ▼
              PandaDoc (contract)         GoHighLevel (contact, tag)   Slack (notify)
```

Each capability the agent has is a class implementing `AgentTool`; `ToolRegistry` collects them and hands their schemas to Claude. Adding a capability means writing a class and listing it in `ToolsModule` — there's no dispatcher to edit.

A product can be set to **approval mode**, in which case a payment posts Yes/Skip buttons to Slack and onboarding only runs once you click.

## API

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | — | Register |
| POST | `/auth/login` | — | Log in |
| POST | `/webhook/:userId` | Stripe signature | Payment received |
| POST | `/webhook/slack/interactivity` | Slack signature | Approve / skip a run |
| GET / POST | `/integrations` | JWT | Read (masked) / save API keys |
| GET | `/products` | JWT | Stripe products + their onboarding config |
| POST | `/products/config` | JWT | Configure a product |
| GET | `/onboarding/log` | JWT | Onboarding history |
| POST | `/agent/chat` | JWT | Ask the agent something |

## Tests

```bash
cd backend && npm test
```

`src/agent/orchestrator.service.spec.ts` pins the behaviour of the tool-use loop: that tool results always get back to the model, that parallel tool calls return in a single turn, that thinking blocks survive the round trip, and that the loop cannot run forever.

## A note on credentials

Each user's third-party API keys are encrypted (AES-256-GCM) under the server's `ENCRYPTION_KEY` before they touch the database, and decrypted only when a tool call needs them. The dashboard only ever sees masked values.

**That key is not rotatable.** Changing it makes every stored credential unreadable and forces every user to reconnect their integrations. Generate it once and back it up.
