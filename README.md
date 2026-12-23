# Future Progress Bar

A live, real-time progress tracker measuring humanity's technological trajectory from **January 1, 2000 (`0%`)** toward **20 civilizational milestones (`100%`)**.

## How It Works

- **Individual Goal Progress:** Each milestone stores a UTC ISO-8601 predicted achievement timestamp down to the minute (`YYYY-MM-DDTHH:MM:00Z`) and updates in real time:
  ```text
  progress = clamp((now - 2000-01-01T00:00:00Z) / (predicted_target_timestamp - 2000-01-01T00:00:00Z), 0, 1)
  ```
- **Overarching Future Progress Bar:** Simple arithmetic average of all 20 tracked goals' live percentages. Once a goal meets its strict binary resolution criterion and is marked achieved, it locks permanently at `100%`.
- **Tech Existence & Availability Only:** Every resolution criterion measures whether the technology or clinical/commercial capability exists and is available—never societal adoption rates or policy compliance.
- **On-Demand Depth:** Clicking any milestone on the main list opens a detail modal with its exact 100% resolution criterion, predicted UTC target timestamp, recent delta, current rationale, trajectory/history chart, and cited update log.

## Project Structure

- `src/data/goals.json` — Canonical version-controlled dataset read directly by the frontend
- `src/data/goals.schema.json` — Formal JSON Schema (Draft 2020-12) for `goals.json`
- `src/lib/progress.ts` — Core live progress math, deterministic UTC formatters, and dataset validator
- `src/components/` — `FutureProgressApp.tsx`, `GoalDetailModal.tsx`, and `GoalHistoryChart.tsx`
- `scripts/validate-goals.ts` — CLI schema and mathematical invariant validator (`npm run validate:goals`)
- `scripts/apply-goal-update.ts` — Deterministic CLI update helper for automated daily runs (`npm run update:goal`)
- `DAILY_UPDATE_GUIDE.md` — Forecasting rubric and daily automated runbook for Antigravity

## Development & Verification Commands

```bash
npm install
npm run dev            # Start local Next.js dev server
npm run validate:goals # Validate src/data/goals.json schema and math invariants
npm test               # Run unit tests (progress math, formatting, dataset integrity)
npm run lint           # Run ESLint
npm run build          # Verify production Next.js build
```

## Automated Daily Updates

See [`DAILY_UPDATE_GUIDE.md`](./DAILY_UPDATE_GUIDE.md) for the forecasting calibration rubric, sign conventions, CLI commands, and verification gates used by automated daily Antigravity updates.
