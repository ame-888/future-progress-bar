# Future Progress Bar — Daily Automated Update Guide

This rubric is designed to be executed once per day by an automated **Antigravity** task. Its job is to inspect verified real-world scientific, clinical, engineering, regulatory, and aerospace developments from the last 24 hours (or since `lastUpdated`), apply disciplined, anchored adjustments to `src/data/goals.json`, verify all build/test/schema gates, and leave the repository in a clean, deployable state.

---

## 1. Core Math & Invariants (Never Violate)

- **Canonical Data File:** `src/data/goals.json` (validated against `src/data/goals.schema.json` via `npm run validate:goals`).
- **Fixed 0% Baseline:** `2000-01-01T00:00:00Z` (never change this).
- **Timestamp Precision:** Every timestamp (`lastUpdated`, `predictedTimestamp`, `achievedAt`, `history[].recordedAt`) MUST be strict UTC ISO-8601 down to the minute: `YYYY-MM-DDTHH:MM:00Z`.
- **Progress Formula:**
  ```text
  progress = clamp((now - 2000-01-01T00:00:00Z) / (predictedTimestamp - 2000-01-01T00:00:00Z), 0, 1)
  ```
- **Overall Progress:** Simple arithmetic mean of all tracked goals' live progress percentages.
- **Tech Existence & Availability Only:** Evaluate strictly whether the *technical, clinical, or commercial capability* exists and meets every clause of the goal's `resolutionCriterion`. Ignore adoption rates, cultural polls, or policy speculation unless they directly alter technical/regulatory availability.

---

## 2. Forecasting Discipline & Delta Calibration

### Golden Rule: Anchor to Yesterday's Exact Timestamp
**Never re-estimate a target year from scratch.** Every update MUST start from the goal's existing `predictedTimestamp` and apply an explicit integer minute shift (`deltaMinutes`).

### Sign Convention (Double-Check Before Applying!)
- **Negative `deltaMinutes` (e.g., `-1440` = -1 day):** Real progress / acceleration -> pulls `predictedTimestamp` **earlier** -> progress bar moves **forward**.
- **Positive `deltaMinutes` (e.g., `+2880` = +2 days):** Setback / trial failure / technical delay -> pushes `predictedTimestamp` **later** -> progress bar moves **backward**.

### Proportional Delta Calibration Rubric

Do **not** leave dates artificially frozen when genuine developments happen, and do **not** introduce wild daily noise on weak rumors. Scale every shift proportionally to actual Bayesian evidence weight:

| Evidence Tier | Typical Examples | Recommended `deltaMinutes` Range |
| --- | --- | --- |
| **No New Signal** | No verified news for this goal since `lastUpdated`, or only repackaged commentary/hype. | **Do not modify goal** (do not append noisy `0`-minute history rows). |
| **Tier 1: Incremental Signal** | Plausible preprint (arXiv/bioRxiv), preclinical animal result, early hardware demo, sub-$100M funding round, procedural regulatory filing, incremental benchmark tick. | **±15 min to ±6 hours** (`15` to `360` min) |
| **Tier 2: Solid Verified Milestone** | Peer-reviewed major-journal paper, Phase I/II trial launch or positive/negative interim readout, major financing (>$100M), hardware fabrication milestone, orbital test flight, commercial approval of a stepping-stone technology. | **±6 hours to ±7 days** (`360` to `10,080` min) |
| **Tier 3: Major Inflection Point** | Pivotal Phase III success or failure, FDA/EMA approval closing a core clinical gap, verified fusion `Q>1` or sustained plasma breakthrough, order-of-magnitude logical qubit leap, crewed lunar landing or uncrewed Mars touchdown, major flagship program cancellation. | **±1 week to ±6 months** (`10,080` to `262,800` min) |
| **Tier 4: Paradigm Shift (Rare)** | Independently replicated physical breakthrough overturning a core bottleneck (e.g., replicated ambient-pressure room-temp superconductor, validated systemic human age reversal) or confirmed multi-year structural collapse of a field's primary pathway. Requires >=2 independent credible sources. | **±6 months to ±3+ years** (`>262,800` min; triggers validator warning—document justification explicitly) |

### Anti-Noise Rules
1. **Deduplicate Coverage:** If five outlets report the same Nature paper or press release, treat it as **one** evidence event—never double-count it on consecutive days.
2. **Discount Marketing Hype:** Unverified corporate claims, CEO timeline tweets, or non-replicated preprints claiming extraordinary results (especially in superconductors, fusion, or longevity) warrant either `0` shift or a tiny Tier 1 nudge until independent data appears.
3. **Respect Asymmetric Verification:** Clinical setbacks (trial deaths, Phase III failures, launch vehicle failures) should shift targets backward just as honestly as positive milestones pull them forward.
4. **Locking Achieved Goals (`100%`):** Only pass `--achieve` when **every quantitative clause** in `resolutionCriterion` is verified by primary regulatory, peer-reviewed, or official telemetry sources. Once locked (`status: "achieved"`), a goal is permanently frozen at `100%` and excluded from future delta updates.

---

## 3. Step-by-Step Daily Execution Workflow

Run the following steps in order from the repository root (`/home/antigravity/ame-888/future-progress-bar` or equivalent checkout):

### Step 1 — Inspect Current State
Read `src/data/goals.json` and check:
- `lastUpdated` (your search window starts from this timestamp up to now)
- All active goal IDs (`status === "in_progress"`), their current `predictedTimestamp`, `resolutionCriterion`, and most recent `history` entry so you do not re-apply news already priced in.

### Step 2 — Run Focused Evidence Research
Search recent developments since `lastUpdated` across the 6 domain clusters covering all 20 goals:
1. **Longevity & Medicine:** `longevity-escape-velocity`, `comprehensive-cancer-cure-availability`, `curative-neurodegenerative-therapy`
2. **Biotech & Food:** `on-demand-bioengineered-organs`, `comprehensive-genetic-disease-editing`, `full-human-ectogenesis`, `cost-parity-cultivated-whole-cut-meat`
3. **Neurotech & BCI:** `whole-brain-emulation`, `full-dive-virtual-reality`
4. **Robotics & Autonomy:** `mass-market-humanoid-robots`, `true-level-5-autonomous-vehicles`
5. **Energy, Physics & Computing:** `commercial-grid-scale-nuclear-fusion`, `room-temperature-ambient-superconductors`, `fault-tolerant-quantum-computer`, `atomically-precise-manufacturing`
6. **Space & Exploration:** `permanent-lunar-base`, `permanent-martian-base`, `artificial-gravity-orbital-habitat`, `commercial-asteroid-mining`, `interstellar-probe-arrival`

Prioritize primary sources: FDA/EMA/regulatory announcements, peer-reviewed journals (*Nature*, *Science*, *NEJM*, *The Lancet*, *Cell*, *PRL*), ClinicalTrials.gov, NASA/ESA/SpaceX/CFS/Quantinuum/IBM/Waymo official releases, and reputable technical journalism.

### Step 3 — Apply Updates Deterministically via CLI Helper
Use the built-in CLI tool `npm run update:goal` rather than manually doing timestamp/percentage math by hand. It guarantees exact minute arithmetic, exact `progressPercent`, synchronized `lastDeltaMinutes`, and full schema validation before writing.

```bash
npm run update:goal -- \
  --id "commercial-grid-scale-nuclear-fusion" \
  --delta-minutes -1440 \
  --summary "CFS completed full cryogenic magnet integration on SPARC ahead of 2027 first-plasma testing, modestly de-risking the downstream ARC schedule." \
  --rationale "High-temperature superconducting magnets propelled SPARC through cryogenic integration, keeping 2027 Q>1 plasma milestones on track while tritium breeding, first-wall durability, and baseload cost competitiveness remain the main hurdles to 2041 commercial grid parity." \
  --source-title "CFS SPARC Cryogenic Integration Milestone" \
  --source-url "https://blog.cfs.energy/..." \
  --source-date "2026-12-24"
```

- Pass `--increment-run` on the **last** `npm run update:goal` call of the daily batch so `dailyUpdateCount` increments exactly once per daily run.
- Keep `summary` concise (1–2 crisp sentences explaining *what happened* and *why* it shifted the timestamp by that amount).
- Keep `currentRationale` fresh and cohesive (2–3 sentences synthesizing the overall technical state of the goal, including the newest update).
- **If ZERO goals had verified news today:** Do not append dummy history entries. Simply update `lastUpdated` to the current UTC minute (`YYYY-MM-DDTHH:MM:00Z`) and increment `dailyUpdateCount` by `1` in `src/data/goals.json`.
- **Visual Highlighting Behavior:** The frontend automatically highlights goals in **orange** if their latest non-zero shift was recorded within 12 hours of `dataset.lastUpdated`, and keeps all unchanged goals **blue**—so updating `lastUpdated` cleanly on every daily run (even zero-change days) ensures yesterday's shifts return to blue.

### Step 4 — Run Mandatory Verification Gates
Every daily run **must** pass all four checks before committing:

```bash
npm run validate:goals
npm test
npm run lint
npm run build
```

If any check fails, fix the issue immediately—never commit a broken dataset or failing build.

### Step 5 — Inspect Diff & Commit
Review `git diff src/data/goals.json` to confirm:
- Only intended goals were updated
- No history entries were deleted or reordered
- All source URLs are real and directly cited from your research
- Overall percentage shift makes intuitive sense

Commit with a descriptive summary message:
```text
chore(data): daily forecast update YYYY-MM-DD

- <goal-id>: <delta> (<short reason>)
- <goal-id>: <delta> (<short reason>)
Overall progress: XX.XXXX% -> YY.YYYY%
```

---

## 4. Schema Quick Reference

See `src/data/goals.schema.json` for the formal JSON Schema (Draft 2020-12).

- `schemaVersion`: `"1.0.0"`
- `baselineTimestamp`: `"2000-01-01T00:00:00Z"`
- `lastUpdated`: `"YYYY-MM-DDTHH:MM:00Z"`
- `dailyUpdateCount`: integer (`>= 1`)
- `goals[]`:
  - `id`: stable kebab-case identifier (never rename once live)
  - `title`: display title
  - `domain`: one of `Longevity | Medicine | Biotech | Neurotech | Robotics | Autonomy | Energy | Materials | Computing | Nanotech | Food | Space`
  - `status`: `"in_progress" | "achieved"`
  - `achievedAt`: `null` or `"YYYY-MM-DDTHH:MM:00Z"`
  - `predictedTimestamp`: `"YYYY-MM-DDTHH:MM:00Z"` (must match latest `history` entry)
  - `lastDeltaMinutes`: integer (must match latest `history` entry)
  - `resolutionCriterion`: strict, binary, tech-availability-only 100% definition
  - `currentRationale`: concise synthesis of current state and forecast basis
  - `history[]`: chronological array of `{ recordedAt, predictedTimestamp, progressPercent, deltaMinutes, summary, sources? }`
