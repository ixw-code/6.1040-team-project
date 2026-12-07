# Shift Happens

A chore coordination app for shared households.

## Deliverables

Find the deliverables for the Project Alpha under [the docs](./design/docs). Our composition and concept design documentation also live under [compositions/](./design/compositions/) and [concepts/](./design/concepts/) respectively.

### User testing

Two residents tested onboarding, chore assignments, photo submission, and swaps on their phones. Manual time entry for availability on mobile is the top F7 priority.

[Task list](./design/user-testing/task-list.md) · [Participant 1 report](./design/user-testing/user-1.md) · [Participant 2 report](./design/user-testing/user-2.md) · [Proposed improvements](./design/user-testing/improvements.md)

### Demo Video
[Watch the demo here!](https://drive.google.com/drive/folders/1Sz3AxyjVtIc0qH6uEVSf0kdBohQzRGZf)

## Local setup

Requirements: Bun 1.4.2, Podman, and a Compose provider (`podman compose version`).
MongoDB 8.0 runs in a container; no separate MongoDB installation is needed.

```sh
bun install --frozen-lockfile
cp .env.example .env
```

Copy the environment file only on first setup; preserve an existing `.env`.
It stays untracked. The example sets `MONGODB_URI` for the local `shift_happens` database
using the development credentials from `compose.yaml`. If you already have
a MongoDB connection setting, use the `MONGODB_URI` key and keep its value.

On macOS, start the Podman machine after restarting your computer:

```sh
podman machine start
```

If no machine exists, run `podman machine init` first. If it is already running,
continue with:

```sh
bun run dev
```

This starts MongoDB, waits for an authenticated read/write check, and starts both
the backend and Vue frontend in watch mode. Open <http://localhost:5173>.
The development backend accepts requests from that origin by default. If you open
the frontend at a different origin, set `PUBLIC_ORIGIN` to that origin before
starting the backend.

The backend runs at <http://127.0.0.1:3000>. Its `/health` route returns HTTP 200
when MongoDB responds and 503 when it is unavailable. Vite forwards `/api` and
`/health` requests from the frontend to that backend, so browser requests can use
relative URLs. Vite uses the same `PORT` setting as the backend and connects
over loopback.

Ctrl+C stops both development servers. MongoDB remains running so local data
stays available.

## Run services separately

Start MongoDB:

```sh
bun run db:up
```

Then run the backend and frontend in separate terminals from the repository root:

```sh
bun run dev:backend
```

```sh
bun run dev:frontend
```

## Deployment

Run these commands from the repository root:

```sh
bun install --frozen-lockfile
bun run build   # frontend build script
bun run start   # backend start script
```

Set `MONGODB_URI` for the deployment database. If the public site uses a host
other than `https://shift-happens.mit-sdg.dev`, also set `PUBLIC_ORIGIN` to its
HTTPS origin. The server listens on port 3000 by default. Check `/health` after
startup.

For optional pre-release testing, run `bun run check:release` against a test
database. It includes the browser tests, which use Playwright and Chromium.
Deployment only uses the commands above.

## Backend tests

Run the tests with `bun test` while MongoDB is running. The suite includes
MongoDB-backed account and Alpha household-to-scheduling HTTP tests.
The CompletionChecking tests supply temporary sessions, roles, and tasks. The application
requires the team's implementations of those operations to serve authenticated requests.
