# Quickscope

Griffin Gaming Partners internal game benchmarking intelligence platform.

## Stack

- Next.js (App Router)
- Prisma + SQLite
- Claude API (metric extraction from files)
- Tailwind CSS v4

## Dev

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Features

- **Browse** — filter and view all benchmark records
- **Query** — natural language + structured filters, returns P25/median/P75 stats
- **Ingest** — upload screenshots/PDFs/spreadsheets (Claude extracts metrics) or manual entry
