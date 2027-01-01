import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  BASELINE_MS,
  BASELINE_TIMESTAMP,
  calculateGoalProgress,
  calculateOverallProgress,
  formatChartDateTick,
  formatDeltaMinutes,
  formatPercentParts,
  formatTargetDateShort,
  formatTargetTimestampUtc,
  getNextUpcomingGoal,
  getOverallCompletionTarget,
  hasGoalChangedInLatestUpdate,
  isValidIsoMinuteUtc,
  sortGoalsByProgress,
  toIsoMinuteUtc,
  validateDataset,
} from "./progress.ts";
import type { Goal, GoalsDataset } from "./types.ts";

test("calculateGoalProgress enforces baseline 0%, exact midpoint 50%, target 100%, and clamping", () => {
  const goal = {
    status: "in_progress" as const,
    achievedAt: null,
    predictedTimestamp: "2050-01-01T00:00:00Z",
  };

  assert.equal(calculateGoalProgress(goal, BASELINE_MS), 0);
  assert.equal(calculateGoalProgress(goal, Date.parse("1995-06-01T00:00:00Z")), 0);

  const midpointMs = BASELINE_MS + (Date.parse(goal.predictedTimestamp) - BASELINE_MS) / 2;
  assert.equal(calculateGoalProgress(goal, midpointMs), 0.5);

  assert.equal(calculateGoalProgress(goal, Date.parse("2050-01-01T00:00:00Z")), 1);
  assert.equal(calculateGoalProgress(goal, Date.parse("2080-01-01T00:00:00Z")), 1);
});

test("calculateGoalProgress locks achieved goals permanently at 100%", () => {
  const achievedGoal = {
    status: "achieved" as const,
    achievedAt: "2032-04-10T12:00:00Z",
    predictedTimestamp: "2040-01-01T00:00:00Z",
  };
  assert.equal(calculateGoalProgress(achievedGoal, Date.parse("2026-12-23T19:00:00Z")), 1);
});

test("calculateOverallProgress computes exact simple arithmetic average", () => {
  const now = Date.parse("2025-01-01T00:00:00Z");
  const goals = [
    { status: "achieved" as const, achievedAt: "2024-01-01T00:00:00Z", predictedTimestamp: "2030-01-01T00:00:00Z" },
    { status: "in_progress" as const, achievedAt: null, predictedTimestamp: "2050-01-01T00:00:00Z" },
  ];
  const g1 = calculateGoalProgress(goals[0], now);
  const g2 = calculateGoalProgress(goals[1], now);
  assert.equal(g1, 1);
  assert.ok(Math.abs(g2 - 0.5) < 0.001);
  assert.equal(calculateOverallProgress(goals, now), (g1 + g2) / 2);
});

test("getOverallCompletionTarget returns exact 100% completion date and governing milestone", () => {
  assert.equal(getOverallCompletionTarget([]), null);

  const mixed = [
    {
      id: "already-done",
      title: "Already Done",
      status: "achieved" as const,
      achievedAt: "2031-05-01T00:00:00Z",
      predictedTimestamp: "2099-01-01T00:00:00Z",
    },
    {
      id: "near",
      title: "Near Milestone",
      status: "in_progress" as const,
      achievedAt: null,
      predictedTimestamp: "2036-09-18T02:30:00Z",
    },
    {
      id: "far",
      title: "Far Milestone",
      status: "in_progress" as const,
      achievedAt: null,
      predictedTimestamp: "2096-02-11T04:15:00Z",
    },
  ];

  const target = getOverallCompletionTarget(mixed);
  assert.ok(target);
  assert.equal(target.isAchieved, false);
  assert.equal(target.timestamp, "2096-02-11T04:15:00Z");
  assert.equal(target.goal.id, "far");
  assert.equal(calculateOverallProgress(mixed, Date.parse(target.timestamp)), 1);
  assert.ok(calculateOverallProgress(mixed, Date.parse(target.timestamp) - 60_000) < 1);

  const nextUpcoming = getNextUpcomingGoal(mixed);
  assert.ok(nextUpcoming);
  assert.equal(nextUpcoming.id, "near");

  const allAchieved = [
    {
      id: "first-done",
      title: "First Done",
      status: "achieved" as const,
      achievedAt: "2030-01-01T00:00:00Z",
      predictedTimestamp: "2035-01-01T00:00:00Z",
    },
    {
      id: "last-done",
      title: "Last Done",
      status: "achieved" as const,
      achievedAt: "2045-06-15T12:00:00Z",
      predictedTimestamp: "2050-01-01T00:00:00Z",
    },
  ];

  const achievedTarget = getOverallCompletionTarget(allAchieved);
  assert.ok(achievedTarget);
  assert.equal(achievedTarget.isAchieved, true);
  assert.equal(achievedTarget.timestamp, "2045-06-15T12:00:00Z");
  assert.equal(achievedTarget.goal.id, "last-done");
  assert.equal(getNextUpcomingGoal(allAchieved), null);
});

test("ISO minute validation and deterministic UTC formatters work accurately", () => {
  assert.equal(isValidIsoMinuteUtc(BASELINE_TIMESTAMP), true);
  assert.equal(isValidIsoMinuteUtc("2064-07-25T14:30:00Z"), true);
  assert.equal(isValidIsoMinuteUtc("2064-07-25T14:30:15Z"), false);
  assert.equal(isValidIsoMinuteUtc("2064-02-30T14:30:00Z"), false);
  assert.equal(toIsoMinuteUtc(Date.parse("2064-07-25T14:30:45Z")), "2064-07-25T14:30:00Z");

  assert.equal(formatTargetDateShort("2064-07-25T14:30:00Z"), "Jul 25, 2064");
  assert.equal(formatTargetTimestampUtc("2064-07-25T14:30:00Z"), "2064-07-25 14:30 UTC");
  assert.equal(
    formatChartDateTick(Date.parse("2041-08-15T10:30:00Z"), 2 * 3_600_000),
    "Aug 15 10:30"
  );
  assert.equal(
    formatChartDateTick(Date.parse("2041-08-15T10:30:00Z"), 30 * 86_400_000),
    "Aug 15, 2041"
  );
  assert.equal(
    formatChartDateTick(Date.parse("2041-08-15T10:30:00Z"), 400 * 86_400_000),
    "Aug 2041"
  );

  const pct = formatPercentParts(0.51158942, 7);
  assert.equal(pct.major, "51.15");
  assert.equal(pct.minor, "89420");
  assert.equal(pct.full, "51.1589420%");

  const fullPct = formatPercentParts(1, 5);
  assert.equal(fullPct.major, "100.00");
  assert.equal(fullPct.minor, "000");

  assert.deepEqual(formatDeltaMinutes(0), {
    label: "No shift (Baseline)",
    shortLabel: "0m",
    direction: "neutral",
  });
  assert.deepEqual(formatDeltaMinutes(-90), {
    label: "-1h 30m (Closer)",
    shortLabel: "-1h 30m",
    direction: "closer",
  });
  assert.deepEqual(formatDeltaMinutes(2880), {
    label: "+2d (Delayed)",
    shortLabel: "+2d",
    direction: "delayed",
  });
});

test("sortGoalsByProgress orders highest progress and nearest targets first", () => {
  const now = Date.parse("2026-12-23T19:00:00Z");
  const sample: Goal[] = [
    {
      id: "far",
      title: "Far Goal",
      domain: "Space",
      status: "in_progress",
      achievedAt: null,
      predictedTimestamp: "2090-01-01T00:00:00Z",
      lastDeltaMinutes: 0,
      resolutionCriterion: "A".repeat(50),
      currentRationale: "B".repeat(50),
      history: [],
    },
    {
      id: "near",
      title: "Near Goal",
      domain: "Computing",
      status: "in_progress",
      achievedAt: null,
      predictedTimestamp: "2036-01-01T00:00:00Z",
      lastDeltaMinutes: 0,
      resolutionCriterion: "A".repeat(50),
      currentRationale: "B".repeat(50),
      history: [],
    },
  ];
  const sorted = sortGoalsByProgress(sample, now);
  assert.equal(sorted[0].id, "near");
  assert.equal(sorted[1].id, "far");
});

test("hasGoalChangedInLatestUpdate flags only non-zero shifts in the latest update window", () => {
  const baselineOnly = {
    history: [
      {
        recordedAt: "2026-12-23T19:00:00Z",
        predictedTimestamp: "2040-01-01T00:00:00Z",
        progressPercent: 67.44,
        deltaMinutes: 0,
        summary: "Initial baseline entry.",
      },
    ],
  };
  assert.equal(hasGoalChangedInLatestUpdate(baselineOnly, "2026-12-23T19:00:00Z"), false);

  const shiftedInLatestBatch = {
    history: [
      ...baselineOnly.history,
      {
        recordedAt: "2026-12-24T23:58:00Z",
        predictedTimestamp: "2039-12-31T00:00:00Z",
        progressPercent: 67.46,
        deltaMinutes: -1440,
        summary: "Shifted closer by 1 day.",
      },
    ],
  };
  // Same batch, including midnight rollover
  assert.equal(hasGoalChangedInLatestUpdate(shiftedInLatestBatch, "2026-12-25T00:02:00Z"), true);
  // Next day's run (~24h later): reverts to unchanged (blue)
  assert.equal(hasGoalChangedInLatestUpdate(shiftedInLatestBatch, "2026-12-26T00:02:00Z"), false);
});

test("canonical src/data/goals.json passes all validation invariants with zero errors", () => {
  const jsonPath = path.resolve(process.cwd(), "src/data/goals.json");
  const dataset = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as GoalsDataset;
  const result = validateDataset(dataset);

  assert.deepEqual(result.errors, [], `Validation errors:\n${result.errors.join("\n")}`);
  assert.equal(result.valid, true);
  assert.equal(dataset.goals.length, 20);
});
