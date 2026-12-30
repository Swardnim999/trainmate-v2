# TrainMate v2

Find fellow train passengers travelling on the same train and date, request to connect, and open a private conversation after mutual acceptance.

TrainMate v2 is powered by an independent **Express, TypeScript, Prisma, PostgreSQL, and Socket.IO** backend API serving a React/Vite single-page application.

[Live frontend](https://trainmate-v2.vercel.app/) · [API liveness](https://trainmate-api.onrender.com/health) · [Deployment guide](deploy/runbooks/free-tier-deployment.md)

The portfolio deployment uses free services. The managed database may be intentionally paused and Render may need time to wake up. The liveness endpoint only checks the API process. A hosted login and two-user demo require the database to be active.

## Features

- Account registration, email confirmation, login and refresh-token rotation.
- Profile editing, train lookup, journey planning and exact train/date matching.
- Companion requests with recipient acceptance, rejection and sender cancellation.
- One-to-one conversations, text messages, read receipts and unread counts.
- Socket.IO notifications, presence and typing signals.
- Blocking, reporting and per-user conversation hiding.

## Architecture

```mermaid
flowchart TD
    A["React / Vite browser"] -->|"REST + JWT"| B["Express controllers"]
    B --> C["Domain services and access checks"]
    C --> D["Prisma repositories"]
    D --> E[("PostgreSQL")]
    C -->|"After successful writes"| F["Socket.IO broadcaster"]
    F -->|"Authorized rooms"| A
```

| Layer | Technology |
|---|---|
| UI | React, Vite, TypeScript, Tailwind, shadcn/ui |
| API | Node.js, Express, TypeScript, Zod |
| Persistence | PostgreSQL, Prisma, SQL migrations |
| Authentication | Signed access JWTs, bcrypt password hashes, server-side refresh records |
| Realtime | Socket.IO |
| Verification | Vitest, PostgreSQL integration tests, Playwright, GitHub Actions |

TrainMate originated from a Lovable/Supabase prototype. Its v2 frontend uses typed REST clients and sockets, with business rules in an independently hosted API. Supabase can host PostgreSQL without owning the API or authentication.

## Data model and engineering decisions

- Users own profiles and journeys. Journeys are indexed by train number and travel date for exact matching.
- Requests store sender, recipient, train/date context and status. Conditional pending-state writes protect acceptance and cancellation from conflicting transitions.
- Conversations store participant IDs and per-user hiding preferences. Messages and read receipts reference conversations. Last-read rows are unique per user and conversation.
- Message creation and inbox preview changes share one Prisma transaction. Socket events follow commit so rolled-back messages do not emit successful notifications.
- Contextual profile access and participant-verified socket rooms enforce authorization. Blocking applies in both directions. Public profile serializers omit account email fields.

Detailed design documents are in [docs/](docs/). The custom API is a modular monolith. Realtime presence is in process memory and the deployment does not guarantee exactly-once delivery.

## Run locally

Prerequisites: Node.js 20+ (use a supported LTS version compatible with the lockfiles), npm, Docker with Compose, and an isolated local PostgreSQL database. Run these commands from the repository root. If backend/.env already exists, skip the copy command and preserve that file. Never use production credentials for testing.

```sh
cd backend
npm ci
cp .env.example .env
npm run db:up
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`. If a local .env exists, preserve it and edit only the required settings. Wait for the local PostgreSQL service to report healthy. Set the following values in backend/.env (local development only).

```dotenv
NODE_ENV=development
PORT=3000
CORS_ORIGIN=http://localhost:8080
API_PUBLIC_ORIGIN=http://localhost:3000
AUTH_ALLOWED_REDIRECT_ORIGINS=http://localhost:8080
DATABASE_URL=postgresql://trainmate:trainmate_dev@localhost:5432/trainmate
JWT_SECRET=REPLACE_WITH_A_RANDOM_LOCAL_SECRET
EMAIL_PROVIDER=console
```

Generate a fresh JWT secret locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Keep it outside Git.

From backend/:

```sh
npm run prisma:generate
npx prisma migrate deploy
npm run dev
```

In a second terminal at the repository root, create or update .env.local:

```dotenv
VITE_API_URL=http://localhost:3000
VITE_SOCKET_URL=http://localhost:3000
```

```sh
npm ci
npm run dev
```

Open http://localhost:8080. Use synthetic accounts. In development the console email transport can provide a verification link in the server logs. Do not expose it. The train directory may need local data populated. Use the app's manual train entry if the directory is empty.

## API examples

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/login | Authenticate |
| POST | /auth/refresh | Rotate refresh token |
| GET | /journeys/me | List own journeys |
| GET | /journeys/:trainNumber/:travelDate/companions | Discover eligible matches |
| POST | /requests | Send companion request |
| PATCH | /requests/:id | Recipient accepts or rejects |
| POST | /conversations | Open or reuse a conversation |
| POST | /conversations/:id/messages | Store a message and update preview |
| PUT | /conversations/:id/last-read | Record read receipt |

All domain routes requiring identity derive it from the authenticated caller. See backend/src/routes for exact contracts.

## Verification

Use disposable data only. The integration suite creates a local test database on port 5433 and its cleanup can remove Compose volumes. Set a separate Compose project name (e.g. `COMPOSE_PROJECT_NAME=trainmate-ci-local`) for the integration run, and ensure the port is available. Never run its teardown against your development or hosted database.

```sh
cd backend
npm run lint
npm run format:check
npm run typecheck
npm test
npm run test:integration
npm run build
cd ..
npx tsc -p tsconfig.app.json --noEmit
npm run lint
npm run build
```

For PowerShell set the separate Compose project name using `$env:COMPOSE_PROJECT_NAME = 'trainmate-ci-local'` before the integration run and remove it afterward. For Playwright, use a disposable local backend database and both local servers. The canonical suite directly updates verification records and deletes its synthetic test accounts.

```sh
npx playwright install chromium
npx playwright test
```

Latest verified local run recorded 643 backend unit/contract tests, 116 isolated PostgreSQL integration tests, 12 canonical Playwright browser flows, and 0 errors in `npx tsc -p tsconfig.app.json --noEmit` (up from 633 backend unit/contract tests at M14).

## Portfolio demo checklist

1. Sign in as two synthetic passengers from separate browser contexts.
2. Plan the same future train/date and discover the other passenger.
3. Send and accept a request, open chat and send a message.
4. Verify peer delivery, persistence after reload, read receipt and unread count.
5. Inspect presence, typing and attachment handling independently.

## Current limitations

- Matching is exact train number and date; ticket ownership is not verified.
- Browser attachments use data URLs and have a conservative 700 KiB cap within the 1 MiB JSON request limit. Private object storage is future work.
- History returns the latest page in chronological order. A complete cursor with timestamp and message ID is future work to handle timestamp ties across pages.
- Unread counts still use per-conversation requests. Batching and measured performance improvements are future work.
- Realtime reconnects restore active room subscriptions; persistence is the source of truth. Long disconnect recovery beyond the latest page and horizontal scaling need additional work.
- Free-tier hosting may sleep or be paused. AWS deployment definitions are optional tooling, with no claim of a live AWS deployment.

For the portfolio, use synthetic accounts and never publish database credentials, verification links, access tokens or private chat content.
