import fs from "node:fs";
import path from "node:path";
import {
  calculateGoalProgress,
  isValidIsoMinuteUtc,
  toIsoMinuteUtc,
  validateDataset,
} from "../src/lib/progress.ts";
import type { GoalSource, GoalsDataset } from "../src/lib/types.ts";

function getArg(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  if (index === -1 || index + 1 >= args.length) return undefined;
  return args[index + 1];
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function printUsage(): void {
  console.error(
    [
      "Usage:",
      "  npm run update:goal -- --id <goal-id> --delta-minutes <integer> --summary \"<concise rationale>\" [options]",
      "",
      "Options:",
      "  --rationale \"<updated currentRationale>\"   Optional full replacement for currentRationale (defaults to --summary)",
      "  --recorded-at \"YYYY-MM-DDTHH:MM:00Z\"       Optional UTC minute timestamp (defaults to current UTC minute)",
      "  --source-title \"<title>\"                   Optional citation title",
      "  --source-url \"https://...\"                 Optional citation URL",
      "  --source-date \"YYYY-MM-DD\"                 Optional citation date",
      "  --achieve                                  Mark goal permanently achieved (locks at 100%)",
      "  --increment-run                            Increment top-level dailyUpdateCount by 1 (use on the final goal of a daily run)",
    ].join("\n")
  );
}

const args = process.argv.slice(2);
const goalId = getArg(args, "--id");
const deltaRaw = getArg(args, "--delta-minutes");
const summary = getArg(args, "--summary");
const rationale = getArg(args, "--rationale");
const recordedAtArg = getArg(args, "--recorded-at");
const sourceTitle = getArg(args, "--source-title");
const sourceUrl = getArg(args, "--source-url");
const sourceDate = getArg(args, "--source-date");
const markAchieved = hasFlag(args, "--achieve");
const incrementRun = hasFlag(args, "--increment-run");

if (!goalId || deltaRaw === undefined || !summary) {
  printUsage();
  process.exit(1);
}

const deltaMinutes = Number(deltaRaw);
if (!Number.isInteger(deltaMinutes)) {
  console.error(`Error: --delta-minutes must be an integer, received "${deltaRaw}"`);
  process.exit(1);
}

const recordedAt = recordedAtArg ?? toIsoMinuteUtc(Date.now());
if (!isValidIsoMinuteUtc(recordedAt)) {
  console.error(`Error: --recorded-at must match YYYY-MM-DDTHH:MM:00Z, received "${recordedAt}"`);
  process.exit(1);
}

const dataPath = path.resolve(process.cwd(), "src/data/goals.json");
const dataset = JSON.parse(fs.readFileSync(dataPath, "utf8")) as GoalsDataset;

const goal = dataset.goals.find((g) => g.id === goalId);
if (!goal) {
  console.error(`Error: Goal "${goalId}" not found in src/data/goals.json`);
  process.exit(1);
}

if (goal.status === "achieved") {
  console.error(`Error: Goal "${goalId}" is already locked as achieved at ${goal.achievedAt}`);
  process.exit(1);
}

const prevPredictedMs = Date.parse(goal.predictedTimestamp);
const nextPredictedMs = prevPredictedMs + deltaMinutes * 60_000;
const nextPredictedIso = markAchieved ? recordedAt : toIsoMinuteUtc(nextPredictedMs);
const effectiveDelta = Math.round((Date.parse(nextPredictedIso) - prevPredictedMs) / 60_000);

goal.predictedTimestamp = nextPredictedIso;
goal.lastDeltaMinutes = effectiveDelta;
goal.currentRationale = rationale ?? summary;

if (markAchieved) {
  goal.status = "achieved";
  goal.achievedAt = recordedAt;
}

const sources: GoalSource[] = [];
if (sourceTitle) {
  const src: GoalSource = { title: sourceTitle };
  if (sourceUrl) src.url = sourceUrl;
  if (sourceDate) src.date = sourceDate;
  sources.push(src);
}

const recordedMs = Date.parse(recordedAt);
const progressPercent = Number(
  (
    calculateGoalProgress(
      {
        status: goal.status,
        achievedAt: goal.achievedAt,
        predictedTimestamp: goal.predictedTimestamp,
      },
      recordedMs
    ) * 100
  ).toFixed(4)
);

goal.history.push({
  recordedAt,
  predictedTimestamp: goal.predictedTimestamp,
  progressPercent,
  deltaMinutes: effectiveDelta,
  summary,
  sources,
});

if (Date.parse(recordedAt) >= Date.parse(dataset.lastUpdated)) {
  dataset.lastUpdated = recordedAt;
}
if (incrementRun) {
  dataset.dailyUpdateCount += 1;
}

const validation = validateDataset(dataset);
if (!validation.valid) {
  console.error("Refusing to write invalid dataset:");
  for (const err of validation.errors) {
    console.error(`  x ${err}`);
  }
  process.exit(1);
}

fs.writeFileSync(dataPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
console.log(`Updated "${goal.id}":`);
console.log(`  Predicted Target: ${goal.predictedTimestamp} (delta: ${effectiveDelta >= 0 ? "+" : ""}${effectiveDelta} min)`);
console.log(`  Progress @ ${recordedAt}: ${progressPercent.toFixed(4)}%`);
if (validation.warnings.length > 0) {
  for (const warning of validation.warnings) {
    console.log(`  Warning: ${warning}`);
  }
}
