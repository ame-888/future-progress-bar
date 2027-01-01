export type GoalDomain =
  | "Longevity"
  | "Medicine"
  | "Biotech"
  | "Neurotech"
  | "Robotics"
  | "Autonomy"
  | "Energy"
  | "Materials"
  | "Computing"
  | "Nanotech"
  | "Food"
  | "Space";

export type GoalStatus = "in_progress" | "achieved";

export interface GoalSource {
  title: string;
  url?: string;
  date?: string;
}

export interface GoalHistoryEntry {
  recordedAt: string;
  predictedTimestamp: string;
  progressPercent: number;
  deltaMinutes: number;
  summary: string;
  sources?: GoalSource[];
}

export interface Goal {
  id: string;
  title: string;
  domain: GoalDomain;
  status: GoalStatus;
  achievedAt: string | null;
  predictedTimestamp: string;
  lastDeltaMinutes: number;
  resolutionCriterion: string;
  currentRationale: string;
  history: GoalHistoryEntry[];
}

export interface GoalsDataset {
  schemaVersion: "1.0.0";
  baselineTimestamp: "2000-01-01T00:00:00Z";
  lastUpdated: string;
  dailyUpdateCount: number;
  goals: Goal[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface FormattedPercent {
  major: string;
  minor: string;
  full: string;
}

export interface FormattedDelta {
  label: string;
  shortLabel: string;
  direction: "closer" | "delayed" | "neutral";
}

export interface OverallCompletionTarget<
  T extends Pick<Goal, "id" | "title" | "status" | "achievedAt" | "predictedTimestamp"> = Goal,
> {
  timestamp: string;
  goal: T;
  isAchieved: boolean;
}
