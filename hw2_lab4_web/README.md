# Lab 4 HW2 — Fair-Play Appeal Tribunal

A React portal for two demonstration dossiers, with an API-backed appeal form and absolute-deadline first-response SLA. The dossier ratings and matrix output are synthetic UI examples; they are not findings or claims about Himass or TanVuu.

## Requirements

- Node.js 20.19+ or 22.12+ (Vite 7 requirement) and npm.
- MongoDB running locally or a reachable MongoDB service.
- Use PowerShell from this `hw2_lab4_web` folder for the commands below.

## Install

```powershell
npm install
```

## Configure the backend

Copy the example environment file and edit the URI if your MongoDB location differs:

```powershell
Copy-Item .env.example .env
```

`.env` must contain `MONGODB_URI`; `PORT` defaults to `3001` if omitted. Example local URI:

```dotenv
PORT=3001
MONGODB_URI=mongodb://127.0.0.1:27017/hw2_fair_play_appeals
```

The server exits with a clear startup error if `MONGODB_URI` is missing or MongoDB cannot be reached. `.env` is git-ignored; never commit real credentials or connection strings.

## Seed demo dossiers

With MongoDB running and `.env` configured:

```powershell
npm run seed
```

The seed script inserts the `himass` and `tanvuu` demo dossier records only when absent. It does not delete or replace existing data, so it can be run again safely.

## Run frontend and backend

Run both workspaces in one terminal:

```powershell
npm run dev
```

Or run separately in two PowerShell terminals, both opened in `hw2_lab4_web`:

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

Open <http://127.0.0.1:5173/dossier/himass> or <http://127.0.0.1:5173/dossier/tanvuu>. The Vite development server proxies `/api` requests to `http://127.0.0.1:3001`. Direct dossier links and refresh depend on Vite's SPA fallback.

## Build and test

```powershell
npm run build
npm test
```

`npm test` runs client Vitest tests and backend Node tests. Client tests stub the API; backend route tests inject model doubles. They verify application logic and request/response behavior, not MongoDB persistence. For an integrated manual check, with MongoDB running, open a dossier, submit a valid appeal, note the appeal reference and SLA deadline, reload, and confirm the same appeal/deadline is returned by the API. The browser countdown uses the device clock because the contract does not define a server-clock endpoint.

## API

- `GET /api/dossiers/:playerID` reads a dossier and its latest appeal/deadline.
- `POST /api/appeals` validates and stores a dossier-bound appeal.
- `GET /api/health` is an operational health endpoint.

Request shapes, validation rules, matrix formula, status codes, error envelopes, and persistence decisions are in [`CONTRACT.md`](./CONTRACT.md). Project progress and actual verification evidence are tracked in [`TASK_DECOMPOSITION.md`](./TASK_DECOMPOSITION.md). Observed AI implementation errors only are listed in [`AI_FAILURE_AUDIT.md`](./AI_FAILURE_AUDIT.md).
