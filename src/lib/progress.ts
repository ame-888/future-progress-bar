import type {
  FormattedDelta,
  FormattedPercent,
  Goal,
  GoalDomain,
  GoalsDataset,
  OverallCompletionTarget,
  ValidationResult,
} from "./types.ts";

export const BASELINE_TIMESTAMP = "2000-01-01T00:00:00Z" as const;
export const BASELINE_MS = Date.parse(BASELINE_TIMESTAMP);

const ISO_MINUTE_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PLACEHOLDER_RE = /\b(TODO|TBD|FIXME|placeholder|lorem ipsum)\b/i;

const VALID_DOMAINS = new Set<GoalDomain>([
  "Longevity",
  "Medicine",
  "Biotech",
  "Neurotech",
  "Robotics",
  "Autonomy",
  "Energy",
  "Materials",
  "Computing",
  "Nanotech",
  "Food",
  "Space",
]);

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function isValidIsoMinuteUtc(timestamp: string): boolean {
  if (!ISO_MINUTE_UTC_RE.test(timestamp)) return false;
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) return false;
  return toIsoMinuteUtc(parsed) === timestamp;
}

export function toIsoMinuteUtc(epochMs: number): string {
  const date = new Date(epochMs);
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}:00Z`;
}

/**
 * Live progress formula:
 * progress = clamp((now - 2000-01-01T00:00:00Z) / (predicted_target_timestamp - 2000-01-01T00:00:00Z), 0, 1)
 * Goals officially marked achieved lock permanently at 1 (100%).
 */
export function calculateGoalProgress(goal: Pick<Goal, "status" | "achievedAt" | "predictedTimestamp">, nowMs: number): number {
  if (goal.status === "achieved" || goal.achievedAt !== null) {
    return 1;
  }
  const targetMs = Date.parse(goal.predictedTimestamp);
  if (Number.isNaN(targetMs) || targetMs <= BASELINE_MS) {
    return 1;
  }
  const ratio = (nowMs - BASELINE_MS) / (targetMs - BASELINE_MS);
  return clamp(ratio, 0, 1);
}

/**
 * Simple arithmetic average of all individual goals' current progress values in [0, 1].
 */
export function calculateOverallProgress(
  goals: ReadonlyArray<Pick<Goal, "status" | "achievedAt" | "predictedTimestamp">>,
  nowMs: number
): number {
  if (goals.length === 0) return 0;
  let total = 0;
  for (const goal of goals) {
    total += calculateGoalProgress(goal, nowMs);
  }
  return clamp(total / goals.length, 0, 1);
}

/**
 * Returns the exact timestamp and governing milestone at which the overall
 * Future Progress Bar reaches 100%:
 * - While any milestone remains in progress, 100% is reached at the latest
 *   predictedTimestamp among in-progress milestones.
 * - Once every milestone is achieved, 100% was reached at the latest achievedAt timestamp.
 */
export function getOverallCompletionTarget<
  T extends Pick<Goal, "id" | "title" | "status" | "achievedAt" | "predictedTimestamp">,
>(goals: ReadonlyArray<T>): OverallCompletionTarget<T> | null {
  if (goals.length === 0) return null;

  const unachieved = goals.filter((goal) => goal.status !== "achieved" && goal.achievedAt === null);

  if (unachieved.length > 0) {
    let latest = unachieved[0];
    let latestMs = Date.parse(latest.predictedTimestamp);

    for (let i = 1; i < unachieved.length; i++) {
      const candidate = unachieved[i];
      const candidateMs = Date.parse(candidate.predictedTimestamp);
      if (
        candidateMs > latestMs ||
        (candidateMs === latestMs && candidate.id.localeCompare(latest.id) > 0)
      ) {
        latest = candidate;
        latestMs = candidateMs;
      }
    }

    return {
      timestamp: latest.predictedTimestamp,
      goal: latest,
      isAchieved: false,
    };
  }

  let latestAchieved = goals[0];
  let latestAchievedTs = latestAchieved.achievedAt ?? latestAchieved.predictedTimestamp;
  let latestAchievedMs = Date.parse(latestAchievedTs);

  for (let i = 1; i < goals.length; i++) {
    const candidate = goals[i];
    const candidateTs = candidate.achievedAt ?? candidate.predictedTimestamp;
    const candidateMs = Date.parse(candidateTs);
    if (
      candidateMs > latestAchievedMs ||
      (candidateMs === latestAchievedMs && candidate.id.localeCompare(latestAchieved.id) > 0)
    ) {
      latestAchieved = candidate;
      latestAchievedTs = candidateTs;
      latestAchievedMs = candidateMs;
    }
  }

  return {
    timestamp: latestAchievedTs,
    goal: latestAchieved,
    isAchieved: true,
  };
}

/**
 * Returns the nearest in-progress milestone (earliest predictedTimestamp),
 * or null if all milestones are already achieved.
 */
export function getNextUpcomingGoal<
  T extends Pick<Goal, "id" | "title" | "status" | "achievedAt" | "predictedTimestamp">,
>(goals: ReadonlyArray<T>): T | null {
  const unachieved = goals.filter((goal) => goal.status !== "achieved" && goal.achievedAt === null);
  if (unachieved.length === 0) return null;

  let earliest = unachieved[0];
  let earliestMs = Date.parse(earliest.predictedTimestamp);

  for (let i = 1; i < unachieved.length; i++) {
    const candidate = unachieved[i];
    const candidateMs = Date.parse(candidate.predictedTimestamp);
    if (
      candidateMs < earliestMs ||
      (candidateMs === earliestMs && candidate.id.localeCompare(earliest.id) < 0)
    ) {
      earliest = candidate;
      earliestMs = candidateMs;
    }
  }

  return earliest;
}

export const LATEST_UPDATE_WINDOW_MS = 12 * 60 * 60 * 1000;

/**
 * Returns true when a goal's latest history entry has a non-zero timestamp shift
 * recorded within the latest update batch window (<= 12 hours prior to dataset.lastUpdated).
 * Anchoring to dataset.lastUpdated ensures multi-minute or midnight-crossing batches stay
 * grouped together, previous days revert to blue on the next daily run, and quiet days
 * with zero shifts render all goals blue.
 */
export function hasGoalChangedInLatestUpdate(
  goal: Pick<Goal, "history">,
  lastUpdatedIso: string
): boolean {
  const latest = goal.history[goal.history.length - 1];
  if (!latest || latest.deltaMinutes === 0) return false;
  const lastUpdatedMs = Date.parse(lastUpdatedIso);
  const recordedMs = Date.parse(latest.recordedAt);
  if (Number.isNaN(lastUpdatedMs) || Number.isNaN(recordedMs)) return false;
  const ageMs = lastUpdatedMs - recordedMs;
  return ageMs >= 0 && ageMs <= LATEST_UPDATE_WINDOW_MS;
}

export function sortGoalsByProgress(goals: ReadonlyArray<Goal>, nowMs: number): Goal[] {
  return [...goals].sort((a, b) => {
    const progressDiff = calculateGoalProgress(b, nowMs) - calculateGoalProgress(a, nowMs);
    if (Math.abs(progressDiff) > 1e-12) return progressDiff;
    const targetDiff = Date.parse(a.predictedTimestamp) - Date.parse(b.predictedTimestamp);
    if (targetDiff !== 0) return targetDiff;
    return a.id.localeCompare(b.id);
  });
}

export function formatPercentParts(progress01: number, totalDecimals: number): FormattedPercent {
  const pct = clamp(progress01, 0, 1) * 100;
  if (pct >= 100) {
    const zeros = totalDecimals > 2 ? "0".repeat(totalDecimals - 2) : "";
    return {
      major: "100.00",
      minor: zeros,
      full: `100.${"0".repeat(totalDecimals)}%`,
    };
  }
  const fixed = pct.toFixed(totalDecimals);
  const dotIndex = fixed.indexOf(".");
  if (dotIndex === -1 || totalDecimals <= 2) {
    return { major: fixed, minor: "", full: `${fixed}%` };
  }
  const major = fixed.slice(0, dotIndex + 3);
  const minor = fixed.slice(dotIndex + 3);
  return {
    major,
    minor,
    full: `${fixed}%`,
  };
}

export function formatTargetDateShort(iso: string): string {
  const date = new Date(Date.parse(iso));
  if (Number.isNaN(date.getTime())) return iso;
  const month = SHORT_MONTHS[date.getUTCMonth()];
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  return `${month} ${day}, ${year}`;
}

export function formatTargetTimestampUtc(iso: string): string {
  const date = new Date(Date.parse(iso));
  if (Number.isNaN(date.getTime())) return iso;
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute} UTC`;
}

export function formatUtcClock(epochMs: number): string {
  const date = new Date(epochMs);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const second = String(date.getUTCSeconds()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute}:${second} UTC`;
}

/**
 * Formats a UTC timestamp tick for the Forecast History Y-axis based on total visible span,
 * so hour-scale shifts render human-readable UTC times while multi-year spans render month/year.
 */
export function formatChartDateTick(epochMs: number, spanMs: number): string {
  const date = new Date(epochMs);
  if (Number.isNaN(date.getTime())) return "";
  const month = SHORT_MONTHS[date.getUTCMonth()];
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();

  if (spanMs < 48 * 3_600_000) {
    const hour = String(date.getUTCHours()).padStart(2, "0");
    const minute = String(date.getUTCMinutes()).padStart(2, "0");
    return `${month} ${day} ${hour}:${minute}`;
  }
  if (spanMs < 180 * 86_400_000) {
    return `${month} ${day}, ${year}`;
  }
  return `${month} ${year}`;
}

export function formatRemainingDuration(
  goal: Pick<Goal, "status" | "achievedAt" | "predictedTimestamp">,
  nowMs: number
): string {
  if (goal.status === "achieved" || goal.achievedAt !== null) {
    return "Achieved";
  }
  const diffMs = Date.parse(goal.predictedTimestamp) - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return "Target window reached";
  }
  const totalMinutes = Math.floor(diffMs / 60_000);
  const minutesPerDay = 60 * 24;
  const daysTotal = Math.floor(totalMinutes / minutesPerDay);
  const years = Math.floor(daysTotal / 365.2425);
  const remDays = Math.floor(daysTotal - years * 365.2425);

  if (years >= 1) {
    return `${years}y ${remDays}d remaining`;
  }
  if (daysTotal >= 1) {
    const remHours = Math.floor((totalMinutes % minutesPerDay) / 60);
    return `${daysTotal}d ${remHours}h remaining`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m remaining`;
}

export function formatDeltaMinutes(deltaMinutes: number): FormattedDelta {
  if (deltaMinutes === 0) {
    return {
      label: "No shift (Baseline)",
      shortLabel: "0m",
      direction: "neutral",
    };
  }

  const direction = deltaMinutes < 0 ? "closer" : "delayed";
  const sign = deltaMinutes < 0 ? "-" : "+";
  const abs = Math.abs(deltaMinutes);

  const MIN_PER_HOUR = 60;
  const MIN_PER_DAY = 1440;
  const MIN_PER_YEAR = Math.round(365.25 * MIN_PER_DAY);

  let magnitude: string;
  if (abs >= MIN_PER_YEAR) {
    const years = Math.floor(abs / MIN_PER_YEAR);
    const days = Math.round((abs % MIN_PER_YEAR) / MIN_PER_DAY);
    magnitude = days > 0 ? `${years}y ${days}d` : `${years}y`;
  } else if (abs >= MIN_PER_DAY) {
    const days = Math.floor(abs / MIN_PER_DAY);
    const hours = Math.round((abs % MIN_PER_DAY) / MIN_PER_HOUR);
    magnitude = hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  } else if (abs >= MIN_PER_HOUR) {
    const hours = Math.floor(abs / MIN_PER_HOUR);
    const mins = abs % MIN_PER_HOUR;
    magnitude = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  } else {
    magnitude = `${abs}m`;
  }

  const descriptor = direction === "closer" ? "Closer" : "Delayed";
  return {
    label: `${sign}${magnitude} (${descriptor})`,
    shortLabel: `${sign}${magnitude}`,
    direction,
  };
}

export function validateDataset(dataset: GoalsDataset): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (dataset.schemaVersion !== "1.0.0") {
    errors.push(`Unsupported schemaVersion: ${String(dataset.schemaVersion)}`);
  }
  if (dataset.baselineTimestamp !== BASELINE_TIMESTAMP) {
    errors.push(`baselineTimestamp must be exactly "${BASELINE_TIMESTAMP}"`);
  }
  if (!isValidIsoMinuteUtc(dataset.lastUpdated)) {
    errors.push(`lastUpdated "${dataset.lastUpdated}" must be UTC ISO-8601 down to the minute (YYYY-MM-DDTHH:MM:00Z)`);
  }
  if (!Number.isInteger(dataset.dailyUpdateCount) || dataset.dailyUpdateCount < 1) {
    errors.push(`dailyUpdateCount must be an integer >= 1`);
  }
  if (!Array.isArray(dataset.goals) || dataset.goals.length === 0) {
    errors.push("goals must be a non-empty array");
    return { valid: false, errors, warnings };
  }

  const seenIds = new Set<string>();
  const lastUpdatedMs = Date.parse(dataset.lastUpdated);

  for (const goal of dataset.goals) {
    const prefix = `Goal "${goal.id ?? "<missing-id>"}"`;

    if (!goal.id || !SLUG_RE.test(goal.id)) {
      errors.push(`${prefix}: id must be kebab-case`);
    } else if (seenIds.has(goal.id)) {
      errors.push(`${prefix}: duplicate id`);
    } else {
      seenIds.add(goal.id);
    }

    if (!goal.title || goal.title.trim().length < 4) {
      errors.push(`${prefix}: title is too short`);
    }
    if (!VALID_DOMAINS.has(goal.domain)) {
      errors.push(`${prefix}: invalid domain "${String(goal.domain)}"`);
    }
    if (goal.status !== "in_progress" && goal.status !== "achieved") {
      errors.push(`${prefix}: invalid status "${String(goal.status)}"`);
    }
    if (!isValidIsoMinuteUtc(goal.predictedTimestamp)) {
      errors.push(`${prefix}: predictedTimestamp "${goal.predictedTimestamp}" must be valid UTC ISO-8601 minute precision`);
    } else if (Date.parse(goal.predictedTimestamp) <= BASELINE_MS) {
      errors.push(`${prefix}: predictedTimestamp must be strictly after ${BASELINE_TIMESTAMP}`);
    }

    if (goal.status === "achieved") {
      if (!goal.achievedAt || !isValidIsoMinuteUtc(goal.achievedAt)) {
        errors.push(`${prefix}: achieved goals must set a valid UTC ISO-8601 achievedAt timestamp`);
      }
    } else if (goal.achievedAt !== null) {
      errors.push(`${prefix}: in_progress goals must have achievedAt = null`);
    }

    if (!Number.isInteger(goal.lastDeltaMinutes)) {
      errors.push(`${prefix}: lastDeltaMinutes must be an integer`);
    }

    if (!goal.resolutionCriterion || goal.resolutionCriterion.trim().length < 40) {
      errors.push(`${prefix}: resolutionCriterion must be at least 40 characters`);
    }
    if (!goal.currentRationale || goal.currentRationale.trim().length < 40) {
      errors.push(`${prefix}: currentRationale must be at least 40 characters`);
    }
    if (
      PLACEHOLDER_RE.test(goal.title) ||
      PLACEHOLDER_RE.test(goal.resolutionCriterion) ||
      PLACEHOLDER_RE.test(goal.currentRationale)
    ) {
      errors.push(`${prefix}: contains placeholder text`);
    }

    if (!Array.isArray(goal.history) || goal.history.length === 0) {
      errors.push(`${prefix}: history must contain at least one baseline entry`);
      continue;
    }

    let prevRecordedMs = -Infinity;
    let prevPredictedMs: number | null = null;

    for (let i = 0; i < goal.history.length; i++) {
      const entry = goal.history[i];
      const hPrefix = `${prefix} history[${i}]`;

      if (!isValidIsoMinuteUtc(entry.recordedAt)) {
        errors.push(`${hPrefix}: recordedAt "${entry.recordedAt}" must be valid UTC ISO-8601 minute precision`);
      }
      if (!isValidIsoMinuteUtc(entry.predictedTimestamp)) {
        errors.push(`${hPrefix}: predictedTimestamp "${entry.predictedTimestamp}" must be valid UTC ISO-8601 minute precision`);
      }

      const recMs = Date.parse(entry.recordedAt);
      const predMs = Date.parse(entry.predictedTimestamp);

      if (recMs < prevRecordedMs) {
        errors.push(`${hPrefix}: history entries must be strictly chronological`);
      }
      if (!Number.isNaN(lastUpdatedMs) && recMs > lastUpdatedMs) {
        errors.push(`${hPrefix}: recordedAt (${entry.recordedAt}) cannot be newer than dataset lastUpdated (${dataset.lastUpdated})`);
      }

      if (!Number.isInteger(entry.deltaMinutes)) {
        errors.push(`${hPrefix}: deltaMinutes must be an integer`);
      } else if (i === 0 && entry.deltaMinutes !== 0) {
        warnings.push(`${hPrefix}: initial baseline entry normally has deltaMinutes = 0`);
      } else if (i > 0 && prevPredictedMs !== null && !Number.isNaN(predMs)) {
        const expectedDelta = Math.round((predMs - prevPredictedMs) / 60_000);
        if (entry.deltaMinutes !== expectedDelta) {
          errors.push(
            `${hPrefix}: deltaMinutes is ${entry.deltaMinutes}, but predictedTimestamp shifted by ${expectedDelta} minutes from previous entry`
          );
        }
        if (Math.abs(entry.deltaMinutes) > 525_600) {
          warnings.push(
            `${hPrefix}: large single-step shift of ${entry.deltaMinutes} minutes (>1 year); verify paradigm-shift justification`
          );
        }
      }

      if (!Number.isNaN(recMs) && !Number.isNaN(predMs)) {
        const expectedProgress =
          goal.status === "achieved" && goal.achievedAt !== null && recMs >= Date.parse(goal.achievedAt)
            ? 100
            : calculateGoalProgress(
                { status: "in_progress", achievedAt: null, predictedTimestamp: entry.predictedTimestamp },
                recMs
              ) * 100;

        if (Math.abs(entry.progressPercent - expectedProgress) > 0.01) {
          errors.push(
            `${hPrefix}: progressPercent (${entry.progressPercent}) differs from formula value (${expectedProgress.toFixed(4)})`
          );
        }
      }

      if (!entry.summary || entry.summary.trim().length < 20) {
        errors.push(`${hPrefix}: summary must be at least 20 characters`);
      }
      if (PLACEHOLDER_RE.test(entry.summary)) {
        errors.push(`${hPrefix}: summary contains placeholder text`);
      }

      if (entry.sources) {
        for (const src of entry.sources) {
          if (!src.title || src.title.trim().length < 3) {
            errors.push(`${hPrefix}: source title is too short`);
          }
          if (src.url && !/^https?:\/\//.test(src.url)) {
            errors.push(`${hPrefix}: source url "${src.url}" must start with http:// or https://`);
          }
        }
      }

      prevRecordedMs = recMs;
      prevPredictedMs = predMs;
    }

    const latest = goal.history[goal.history.length - 1];
    if (latest.predictedTimestamp !== goal.predictedTimestamp) {
      errors.push(
        `${prefix}: predictedTimestamp (${goal.predictedTimestamp}) must match latest history entry (${latest.predictedTimestamp})`
      );
    }
    if (latest.deltaMinutes !== goal.lastDeltaMinutes) {
      errors.push(
        `${prefix}: lastDeltaMinutes (${goal.lastDeltaMinutes}) must match latest history entry (${latest.deltaMinutes})`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
