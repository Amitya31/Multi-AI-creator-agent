# Multi-AI Creator Agent

A multi-agent AI content platform. You write one prompt, a planner turns it into a pipeline of specialised agents, and a background worker runs each step, passing its output to the next.

**Live:** https://multi-ai-creator-agent.vercel.app
**Worker (queue consumer):** https://github.com/Amitya31/Multi-AI-creator-agent-worker

## How it works

```text
Prompt
  │
  ▼
Next.js API ──► Planner (Gemini, validated with Zod; keyword rules when no Gemini key is set)
  │
  ├──► PostgreSQL: task + one row per step
  ▼
BullMQ / Redis queue
  │
  ▼
Worker (separate repo): one job per step ──► Groq or Gemini
  │
  ├──► saves output, model and token usage
  └──► queues the next step, or completes the task and deducts credits
```

The task page polls the API and shows each step's status and output as it runs.

## Agents

| Agent | Job |
|---|---|
| Outline | Creates a structured outline |
| Writer | Writes long-form content |
| SEO | Optimises the content for search |
| Title | Generates titles |
| Summarizer | Summarises the content |

## Design notes

- **Long work stays off the request path.** The API plans the task, saves it and queues the first step. The worker does the generation.
- **Steps are claimed atomically.** The worker moves a step from `pending` to `processing` in a single conditional update, so two jobs can't run the same step.
- **Failed steps are retried.** Each step gets up to 3 attempts with exponential backoff before the task is marked failed.
- **Stuck tasks are cleaned up.** An hourly sweeper in the worker fails tasks that stopped making progress.
- **Usage is metered.** Tokens are recorded per step and deducted from the user's credits when the task completes.
- **Payments use a verified webhook.** Stripe signatures are checked, and the credit top-up and its ledger entry are written in one transaction.

## Tech stack

Next.js, React, TypeScript, PostgreSQL, Prisma, BullMQ, Redis, Gemini, Groq, Stripe, Zod, Tailwind CSS

## Run locally

You need Node.js, PostgreSQL and Redis.

```bash
git clone https://github.com/Amitya31/Multi-AI-creator-agent.git
cd Multi-AI-creator-agent
npm install
```

Create a `.env` file:

```env
DATABASE_URL=
REDIS_URL=
JWT_SECRET=
NEXT_PUBLIC_APP_URL=http://localhost:3000

GEMINI_API_KEY=
GEMINI_MODEL=
GEMINI_PLANNER_MODEL=

STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
```

Then:

```bash
npx prisma migrate dev
npm run dev
```

The database also needs a row for each agent (`outline`, `writer`, `seo`, `title`, `summarizer`), owned by the `admin@example.com` user.

Tasks stay pending until the [worker](https://github.com/Amitya31/Multi-AI-creator-agent-worker) is running against the same database and Redis.
