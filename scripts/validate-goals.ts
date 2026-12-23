import fs from "node:fs";
import path from "node:path";
import {
  calculateOverallProgress,
  formatPercentParts,
  validateDataset,
} from "../src/lib/progress.ts";
import type { GoalsDataset } from "../src/lib/types.ts";

const dataPath = path.resolve(process.cwd(), "src/data/goals.json");
const raw = fs.readFileSync(dataPath, "utf8");
const dataset = JSON.parse(raw) as GoalsDataset;

const result = validateDataset(dataset);
const snapshotMs = Date.parse(dataset.lastUpdated);
const overall = calculateOverallProgress(dataset.goals, snapshotMs);
const formattedOverall = formatPercentParts(overall, 4).full;

console.log(`Future Progress Bar Dataset Validator`);
console.log(`  File:         ${path.relative(process.cwd(), dataPath)}`);
console.log(`  Goals:        ${dataset.goals.length}`);
console.log(`  Last Updated: ${dataset.lastUpdated} (update #${dataset.dailyUpdateCount})`);
console.log(`  Overall @ TS: ${formattedOverall}`);

if (result.warnings.length > 0) {
  console.log(`\nWarnings (${result.warnings.length}):`);
  for (const warning of result.warnings) {
    console.log(`  - ${warning}`);
  }
}

if (!result.valid) {
  console.error(`\nValidation FAILED with ${result.errors.length} error(s):`);
  for (const error of result.errors) {
    console.error(`  x ${error}`);
  }
  process.exit(1);
}

console.log(`\nValidation PASSED (0 errors).`);
