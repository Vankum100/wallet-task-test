# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: NUMERIC(20,2), Prisma Decimal and GraphQL strings preserve cents through JSON serialization (prisma/schema.prisma, src/ledger.ts).

<!-- OWNER: which type you store and return amounts as, and why; what the
README output would look like with the other option -->


## Primary keys and seed data

Chosen: SERIAL with setval after explicit seed IDs prevents collisions. The first new transaction starts at 71 (ledger migration).

<!-- OWNER: what happens on the first insert after the seed, and how you
handled it -->


## Balance and available

Chosen: The postings view sums completed signed entries and subtracts open outgoing holds for available funds. A terminal child closes the full hold. Entry 24 settles 64.50 and releases the rest of hold 23. Failed entries never post (ledger migration).

<!-- OWNER: which transactions count towards balance and towards available
(statuses, holds, parent_id), with an example from the data -->


## Monthly stats

Chosen: Group external completed entries by UTC month and currency to avoid implicit FX. Count refunds and reversals in their actual direction and month. Internal transfers move balances without changing user income (src/wallet.query.ts).

<!-- OWNER: how months are cut (time zone), what counts as income and
expense (own-account transfers, refunds, chargebacks), and what you do about
accounts in different currencies -->


## Mutations and concurrency

Chosen: Lock request keys and then account rows in ascending ID order across replicas. Read available funds after locking under READ COMMITTED, then insert one atomic posting pair. A unique request ID guards retries (src/ledger.ts).

<!-- OWNER: what stops two concurrent withdrawals or transfers from
overdrawing an account when the app runs in two replicas -->


## Nested data in GraphQL

Chosen: Four reads per existing user in one repeatable snapshot cover identity, balances, history and monthly totals. This avoids per-account queries but still loads history when omitted (src/wallet.query.ts).

<!-- OWNER: how user -> accounts -> transactions / monthlyStats are loaded,
and what queries hit the database for the README query (without
transactions) -->


## Database initialization

Chosen: One migration job gates both replicas. Prisma tracks applied migrations across restarts so seed rows are inserted once (docker-compose.yml).

<!-- OWNER: how and where migrations run, what happens when two replicas
start at the same time, and how you would make them run exactly once -->


## Dockerfile

Chosen: Multi-stage Node 24 build keeps compilers and Prisma CLI outside the non-root runtime. The initial local image was approximately 186 MB. Readiness is probed every five seconds (Dockerfile, docker-compose.yml).

<!-- OWNER: what ends up in the final image and why; its size and start
time -->


## Template conventions

Chosen: Keep strict TypeScript, shutdown hooks and port 3917. A single Nest application shares one database transaction boundary. Process-local locks and caches cannot coordinate independent replicas. Generate Prisma from the locked dependencies during installation (src/main.ts, package.json).

<!-- OWNER: which conventions from .claude/skills you kept, changed or
removed, and why -->


## What I delegated

Chosen: AI assistance covered code review, changes, documentation and Docker verification. The supplied workspace already contained the ledger, queries and mutations. Integration checks live in tests/wallet.test.mjs.

<!-- OWNER: what you wrote or decided yourself, what you delegated to a
tool, and how you checked the result -->
