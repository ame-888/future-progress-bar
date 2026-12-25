"use client";

import { useEffect, useMemo, useState } from "react";
import {
  calculateGoalProgress,
  calculateOverallProgress,
  formatDeltaMinutes,
  formatPercentParts,
  formatTargetDateShort,
  formatTargetTimestampUtc,
  formatUtcClock,
  hasGoalChangedInLatestUpdate,
  sortGoalsByProgress,
} from "@/lib/progress";
import type { GoalsDataset } from "@/lib/types";
import { GoalDetailModal } from "./GoalDetailModal";

interface FutureProgressAppProps {
  dataset: GoalsDataset;
}

export function FutureProgressApp({ dataset }: FutureProgressAppProps) {
  // Initialize deterministically to dataset.lastUpdated for hydration safety,
  // then switch immediately to live wall-clock time on the client.
  const initialMs = useMemo(() => Date.parse(dataset.lastUpdated), [dataset.lastUpdated]);
  const [nowMs, setNowMs] = useState<number>(initialMs);
  const [isLiveClock, setIsLiveClock] = useState<boolean>(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => {
      setNowMs(Date.now());
    };

    const initialTimer = window.setTimeout(() => {
      setIsLiveClock(true);
      tick();
    }, 0);

    const intervalId = window.setInterval(tick, 200);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, []);

  const overallProgress = calculateOverallProgress(dataset.goals, nowMs);
  const overallPercent = formatPercentParts(overallProgress, 7);

  // Keep sort order stable during live ticks using the dataset snapshot order
  const orderedGoals = useMemo(
    () => sortGoalsByProgress(dataset.goals, initialMs),
    [dataset.goals, initialMs]
  );

  const selectedGoal = useMemo(
    () => dataset.goals.find((goal) => goal.id === selectedGoalId) ?? null,
    [dataset.goals, selectedGoalId]
  );

  const achievedCount = useMemo(
    () => dataset.goals.filter((goal) => goal.status === "achieved" || goal.achievedAt !== null).length,
    [dataset.goals]
  );

  const changedGoalIds = useMemo(() => {
    const ids = new Set<string>();
    for (const goal of dataset.goals) {
      if (hasGoalChangedInLatestUpdate(goal, dataset.lastUpdated)) {
        ids.add(goal.id);
      }
    }
    return ids;
  }, [dataset.goals, dataset.lastUpdated]);

  return (
    <div className="page-shell">
      <main className="main-container">
        <header className="hero-header">
          <h1 className="site-title">FUTURE PROGRESS BAR</h1>
          <p className="site-subtitle">
            Humanity&apos;s real-time trajectory from Jan 1, 2000 toward {dataset.goals.length} civilizational breakthroughs.
          </p>
        </header>

        {/* Overarching Future Progress Bar */}
        <section className="hero-panel" aria-label="Overall Future Progress Bar">
          <div className="hero-meta-top">
            <span className="hero-label">OVERALL PROGRESS</span>
            <time
              className="live-clock mono"
              dateTime={new Date(nowMs).toISOString()}
              suppressHydrationWarning
            >
              {isLiveClock ? formatUtcClock(nowMs) : formatTargetTimestampUtc(dataset.lastUpdated)}
            </time>
          </div>

          <div className="hero-readout mono" aria-live="off" aria-label={`Overall progress ${overallPercent.full}`}>
            <span className="hero-pct-major">{overallPercent.major}</span>
            <span className="hero-pct-minor">{overallPercent.minor}</span>
            <span className="hero-pct-symbol">%</span>
          </div>

          <div
            className="hero-bar-track"
            role="progressbar"
            aria-label="Overall Future Progress Bar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Number((overallProgress * 100).toFixed(4))}
          >
            <span className="track-tick" style={{ left: "25%" }} aria-hidden="true" />
            <span className="track-tick" style={{ left: "50%" }} aria-hidden="true" />
            <span className="track-tick" style={{ left: "75%" }} aria-hidden="true" />
            <div
              className="hero-bar-fill"
              style={{ width: `${overallProgress * 100}%` }}
            />
          </div>

          <div className="hero-scale-labels mono">
            <span>0% · 2000-01-01</span>
            <span className="hero-scale-center">
              {achievedCount > 0
                ? `${achievedCount} / ${dataset.goals.length} ACHIEVED`
                : `MEAN OF ${dataset.goals.length} MILESTONES`}
            </span>
            <span>100% · ALL ACHIEVED</span>
          </div>
        </section>

        {/* Single Flat List of Individual Goal Bars */}
        <section className="goals-section" aria-label="Individual Technological Goals">
          <div className="goals-list-header mono" aria-hidden="true">
            <span className="goals-list-header-left">
              <span>MILESTONE</span>
              <span className="color-legend">
                <span className="legend-item">
                  <span className="legend-dot legend-dot-blue" />
                  Unchanged
                </span>
                <span className="legend-item">
                  <span className="legend-dot legend-dot-orange" />
                  Changed{changedGoalIds.size > 0 ? ` (${changedGoalIds.size})` : ""}
                </span>
              </span>
            </span>
            <span className="goals-list-header-right">
              <span>TARGET DATE</span>
              <span>PROGRESS</span>
            </span>
          </div>

          <ol className="goals-list">
            {orderedGoals.map((goal, index) => {
              const progress01 = calculateGoalProgress(goal, nowMs);
              const pct = formatPercentParts(progress01, 5);
              const isAchieved = goal.status === "achieved" || goal.achievedAt !== null;
              const isChanged = !isAchieved && changedGoalIds.has(goal.id);
              const delta = formatDeltaMinutes(goal.lastDeltaMinutes);
              const rank = String(index + 1).padStart(2, "0");

              return (
                <li key={goal.id} className="goal-list-item">
                  <button
                    type="button"
                    id={`goal-row-${goal.id}`}
                    className={`goal-row ${isAchieved ? "is-achieved" : isChanged ? "is-changed" : ""}`}
                    onClick={() => setSelectedGoalId(goal.id)}
                    aria-label={`${goal.title}, ${pct.full}, predicted target ${formatTargetDateShort(goal.predictedTimestamp)}${isChanged ? `, changed ${delta.label} in latest update` : ", unchanged in latest update"}. Open details.`}
                  >
                    <div className="goal-row-top">
                      <div className="goal-title-wrap">
                        <span className="goal-index mono" aria-hidden="true">
                          {rank}
                        </span>
                        <span className="goal-title">{goal.title}</span>
                        {isAchieved ? (
                          <span className="goal-achieved-tag mono">ACHIEVED</span>
                        ) : isChanged ? (
                          <span
                            className="goal-changed-tag mono"
                            title={`Updated in latest audit: ${delta.label}`}
                          >
                            {delta.shortLabel}
                          </span>
                        ) : null}
                      </div>

                      <div className="goal-metrics mono">
                        <span className="goal-target">
                          {formatTargetDateShort(
                            isAchieved && goal.achievedAt ? goal.achievedAt : goal.predictedTimestamp
                          )}
                        </span>
                        <span className="goal-percent">
                          <span className="pct-major">{pct.major}</span>
                          <span className="pct-minor">{pct.minor}%</span>
                        </span>
                        <span className="goal-chevron" aria-hidden="true">
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                            <path
                              d="M5.25 3.25L9 7L5.25 10.75"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </div>
                    </div>

                    <div className="progress-track" aria-hidden="true">
                      <div
                        className={`progress-fill ${isAchieved ? "is-achieved" : isChanged ? "is-changed" : ""}`}
                        style={{ width: `${progress01 * 100}%` }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        <footer className="site-footer mono">
          <span>
            Orange bars shifted in the latest audit · Blue bars held steady · Click any milestone for details
          </span>
          <span>Last audited {formatTargetTimestampUtc(dataset.lastUpdated)}</span>
        </footer>
      </main>

      {selectedGoal ? (
        <GoalDetailModal
          goal={selectedGoal}
          nowMs={nowMs}
          isChanged={changedGoalIds.has(selectedGoal.id)}
          onClose={() => setSelectedGoalId(null)}
        />
      ) : null}
    </div>
  );
}
