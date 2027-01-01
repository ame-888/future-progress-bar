"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  calculateGoalProgress,
  calculateOverallProgress,
  formatDeltaMinutes,
  formatPercentParts,
  formatRemainingDuration,
  formatTargetDateShort,
  formatTargetTimestampUtc,
  formatUtcClock,
  getNextUpcomingGoal,
  getOverallCompletionTarget,
  hasGoalChangedInLatestUpdate,
  sortGoalsByProgress,
} from "@/lib/progress";
import type { GoalsDataset } from "@/lib/types";
import { GoalDetailModal } from "./GoalDetailModal";

interface FutureProgressAppProps {
  dataset: GoalsDataset;
}

type GoalFilter = "all" | "changed" | "unchanged" | "achieved";

const MINOR_TICKS = [10, 20, 30, 40, 60, 70, 80, 90] as const;
const MAJOR_TICKS = [25, 50, 75] as const;

export function FutureProgressApp({ dataset }: FutureProgressAppProps) {
  // Initialize deterministically to dataset.lastUpdated for hydration safety,
  // then switch immediately to live wall-clock time on the client.
  const initialMs = useMemo(() => Date.parse(dataset.lastUpdated), [dataset.lastUpdated]);
  const [nowMs, setNowMs] = useState<number>(initialMs);
  const [isLiveClock, setIsLiveClock] = useState<boolean>(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<GoalFilter>("all");
  const lastTriggerRef = useRef<HTMLElement | null>(null);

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

  const rankById = useMemo(() => {
    const map = new Map<string, number>();
    orderedGoals.forEach((goal, index) => {
      map.set(goal.id, index + 1);
    });
    return map;
  }, [orderedGoals]);

  const completionTarget = useMemo(
    () => getOverallCompletionTarget(dataset.goals),
    [dataset.goals]
  );

  const nextUpcomingGoal = useMemo(
    () => getNextUpcomingGoal(dataset.goals),
    [dataset.goals]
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

  const unchangedCount = useMemo(
    () =>
      dataset.goals.filter(
        (goal) => goal.status !== "achieved" && goal.achievedAt === null && !changedGoalIds.has(goal.id)
      ).length,
    [dataset.goals, changedGoalIds]
  );

  const visibleGoals = useMemo(() => {
    if (activeFilter === "all") return orderedGoals;
    if (activeFilter === "achieved") {
      return orderedGoals.filter((goal) => goal.status === "achieved" || goal.achievedAt !== null);
    }
    if (activeFilter === "changed") {
      return orderedGoals.filter(
        (goal) => goal.status !== "achieved" && goal.achievedAt === null && changedGoalIds.has(goal.id)
      );
    }
    return orderedGoals.filter(
      (goal) => goal.status !== "achieved" && goal.achievedAt === null && !changedGoalIds.has(goal.id)
    );
  }, [orderedGoals, activeFilter, changedGoalIds]);

  const selectedGoal = useMemo(
    () => dataset.goals.find((goal) => goal.id === selectedGoalId) ?? null,
    [dataset.goals, selectedGoalId]
  );

  const modalNavigationList = useMemo(() => {
    if (!selectedGoalId) return visibleGoals;
    return visibleGoals.some((goal) => goal.id === selectedGoalId) ? visibleGoals : orderedGoals;
  }, [visibleGoals, orderedGoals, selectedGoalId]);

  const selectedNavIndex = useMemo(
    () => (selectedGoalId ? modalNavigationList.findIndex((goal) => goal.id === selectedGoalId) : -1),
    [modalNavigationList, selectedGoalId]
  );

  const openGoalModal = useCallback((goalId: string, trigger?: HTMLElement | null) => {
    if (trigger) {
      lastTriggerRef.current = trigger;
    }
    setSelectedGoalId(goalId);
  }, []);

  const closeGoalModal = useCallback(() => {
    setSelectedGoalId(null);
    const trigger = lastTriggerRef.current;
    if (trigger && trigger.isConnected) {
      window.requestAnimationFrame(() => {
        trigger.focus();
      });
    }
  }, []);

  const handleSelectPrevGoal = useMemo(() => {
    if (selectedNavIndex <= 0) return undefined;
    const prevId = modalNavigationList[selectedNavIndex - 1].id;
    return () => setSelectedGoalId(prevId);
  }, [modalNavigationList, selectedNavIndex]);

  const handleSelectNextGoal = useMemo(() => {
    if (selectedNavIndex < 0 || selectedNavIndex >= modalNavigationList.length - 1) return undefined;
    const nextId = modalNavigationList[selectedNavIndex + 1].id;
    return () => setSelectedGoalId(nextId);
  }, [modalNavigationList, selectedNavIndex]);

  const isCompletionGoalChanged = Boolean(
    completionTarget && !completionTarget.isAchieved && changedGoalIds.has(completionTarget.goal.id)
  );
  const completionDateShort = completionTarget ? formatTargetDateShort(completionTarget.timestamp) : null;

  return (
    <div className="page-shell">
      <main className="main-container">
        <header className="hero-header">
          <h1 className="site-title">FUTURE PROGRESS BAR</h1>
          <p className="site-subtitle">
            Humanity&apos;s real-time trajectory from Jan 1, 2000 toward 100% completion across {dataset.goals.length} civilizational breakthroughs.
          </p>
        </header>

        {/* Overarching Future Progress Bar & 100% End Date Instrument */}
        <section className="hero-panel" aria-label="Overall Future Progress Bar">
          <div className="hero-topbar">
            <span className="hero-label mono">
              OVERALL TRAJECTORY
              <span className="meta-sep" aria-hidden="true">·</span>
              {achievedCount > 0
                ? `${achievedCount} / ${dataset.goals.length} ACHIEVED`
                : `${dataset.goals.length} MILESTONES`}
            </span>
            <time
              className="live-clock mono"
              dateTime={new Date(nowMs).toISOString()}
              suppressHydrationWarning
            >
              {isLiveClock ? formatUtcClock(nowMs) : formatTargetTimestampUtc(dataset.lastUpdated)}
            </time>
          </div>

          <div className="hero-stage">
            <div className="hero-progress-col">
              <span className="hero-eyebrow mono">CURRENT PROGRESS</span>
              <div
                className="hero-readout mono"
                aria-live="off"
                aria-label={`Overall progress ${overallPercent.full}`}
              >
                <span className="hero-pct-major">{overallPercent.major}</span>
                <span className="hero-pct-minor">{overallPercent.minor}</span>
                <span className="hero-pct-symbol">%</span>
              </div>
              <p className="hero-subline mono">
                <span>0% on Jan 1, 2000</span>
                <span className="meta-sep" aria-hidden="true">·</span>
                <span>Mean of {dataset.goals.length} tracked goals</span>
              </p>
            </div>

            {completionTarget ? (
              <div className="hero-enddate-col" id="hero-end-date-summary">
                <div className="hero-enddate-header">
                  <span className="hero-eyebrow hero-eyebrow-end mono">
                    {completionTarget.isAchieved ? "100% ACHIEVED DATE" : "100% END DATE"}
                  </span>
                  {isCompletionGoalChanged ? (
                    <span
                      className="goal-changed-tag mono"
                      title={`Updated in latest audit: ${formatDeltaMinutes(completionTarget.goal.lastDeltaMinutes).label}`}
                    >
                      {formatDeltaMinutes(completionTarget.goal.lastDeltaMinutes).shortLabel}
                    </span>
                  ) : null}
                </div>

                <time
                  className="hero-enddate-value"
                  dateTime={completionTarget.timestamp}
                  id="overall-100-end-date"
                >
                  {completionDateShort}
                </time>

                <div className="hero-enddate-meta mono">
                  <span className="hero-enddate-remaining">
                    {completionTarget.isAchieved
                      ? "All milestones achieved"
                      : formatRemainingDuration(completionTarget.goal, nowMs)}
                  </span>
                  <span className="meta-sep" aria-hidden="true">·</span>
                  <span className="hero-enddate-utc">
                    {formatTargetTimestampUtc(completionTarget.timestamp)}
                  </span>
                </div>

                <button
                  type="button"
                  id="hero-end-date-goal-btn"
                  className="hero-horizon-link"
                  onClick={(event) => openGoalModal(completionTarget.goal.id, event.currentTarget)}
                >
                  <span className="hero-horizon-prefix">Final milestone:</span>
                  <span className="hero-horizon-name">{completionTarget.goal.title}</span>
                  <span className="hero-horizon-arrow" aria-hidden="true">→</span>
                </button>
              </div>
            ) : null}
          </div>

          <div className="hero-gauge-wrap">
            <div
              className="hero-bar-track"
              role="progressbar"
              aria-label="Overall Future Progress Bar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Number((overallProgress * 100).toFixed(4))}
            >
              {MINOR_TICKS.map((pos) => (
                <span
                  key={pos}
                  className="track-tick track-tick-minor"
                  style={{ left: `${pos}%` }}
                  aria-hidden="true"
                />
              ))}
              {MAJOR_TICKS.map((pos) => (
                <span
                  key={pos}
                  className="track-tick track-tick-major"
                  style={{ left: `${pos}%` }}
                  aria-hidden="true"
                />
              ))}
              <div
                className="hero-bar-fill"
                style={{ width: `${overallProgress * 100}%` }}
              />
            </div>

            <div className="hero-scale-labels mono">
              <span className="scale-anchor scale-anchor-start">
                <span className="scale-pct">0%</span>
                <span className="scale-date">Jan 1, 2000</span>
              </span>

              {nextUpcomingGoal ? (
                <button
                  type="button"
                  id="hero-next-milestone-btn"
                  className="scale-next-trigger mono"
                  onClick={(event) => openGoalModal(nextUpcomingGoal.id, event.currentTarget)}
                  title={`Inspect nearest milestone: ${nextUpcomingGoal.title}`}
                >
                  <span className="scale-next-label">Next milestone</span>
                  <span className="scale-next-date">
                    {formatTargetDateShort(nextUpcomingGoal.predictedTimestamp)}
                  </span>
                </button>
              ) : (
                <span className="hero-scale-center">
                  ALL {dataset.goals.length} MILESTONES ACHIEVED
                </span>
              )}

              <span className="scale-anchor scale-anchor-end">
                <span className="scale-pct scale-pct-end">100%</span>
                <span className="scale-end-date">
                  {completionDateShort ?? "All Achieved"}
                </span>
              </span>
            </div>
          </div>
        </section>

        {/* Tracked Milestones List */}
        <section className="goals-section" aria-labelledby="milestones-heading">
          <div className="goals-toolbar">
            <div className="goals-toolbar-left">
              <h2 id="milestones-heading" className="goals-section-title mono">
                MILESTONES
              </h2>

              <div className="filter-group" role="group" aria-label="Filter milestones by audit status">
                <button
                  type="button"
                  id="filter-goals-all"
                  className={`filter-pill mono ${activeFilter === "all" ? "is-active" : ""}`}
                  aria-pressed={activeFilter === "all"}
                  onClick={() => setActiveFilter("all")}
                >
                  <span>All</span>
                  <span className="filter-count">{dataset.goals.length}</span>
                </button>

                <button
                  type="button"
                  id="filter-goals-changed"
                  className={`filter-pill filter-pill-changed mono ${activeFilter === "changed" ? "is-active" : ""}`}
                  aria-pressed={activeFilter === "changed"}
                  onClick={() => setActiveFilter("changed")}
                >
                  <span className="legend-dot legend-dot-orange" aria-hidden="true" />
                  <span>Changed</span>
                  <span className="filter-count">{changedGoalIds.size}</span>
                </button>

                <button
                  type="button"
                  id="filter-goals-unchanged"
                  className={`filter-pill filter-pill-unchanged mono ${activeFilter === "unchanged" ? "is-active" : ""}`}
                  aria-pressed={activeFilter === "unchanged"}
                  onClick={() => setActiveFilter("unchanged")}
                >
                  <span className="legend-dot legend-dot-blue" aria-hidden="true" />
                  <span>Unchanged</span>
                  <span className="filter-count">{unchangedCount}</span>
                </button>

                {achievedCount > 0 ? (
                  <button
                    type="button"
                    id="filter-goals-achieved"
                    className={`filter-pill filter-pill-achieved mono ${activeFilter === "achieved" ? "is-active" : ""}`}
                    aria-pressed={activeFilter === "achieved"}
                    onClick={() => setActiveFilter("achieved")}
                  >
                    <span className="legend-dot legend-dot-emerald" aria-hidden="true" />
                    <span>Achieved</span>
                    <span className="filter-count">{achievedCount}</span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="goals-list-header-right mono" aria-hidden="true">
              <span>TARGET DATE</span>
              <span>PROGRESS</span>
            </div>
          </div>

          {visibleGoals.length === 0 ? (
            <div className="goals-empty-state">
              <p className="goals-empty-copy">
                {activeFilter === "changed"
                  ? "No milestones shifted in the latest daily audit."
                  : "No milestones match this filter."}
              </p>
              <button
                type="button"
                id="filter-goals-reset"
                className="goals-empty-reset mono"
                onClick={() => setActiveFilter("all")}
              >
                Show all {dataset.goals.length} milestones
              </button>
            </div>
          ) : (
            <ol className="goals-list">
              {visibleGoals.map((goal) => {
                const progress01 = calculateGoalProgress(goal, nowMs);
                const pct = formatPercentParts(progress01, 5);
                const isAchieved = goal.status === "achieved" || goal.achievedAt !== null;
                const isChanged = !isAchieved && changedGoalIds.has(goal.id);
                const isHorizonGoal = completionTarget?.goal.id === goal.id;
                const delta = formatDeltaMinutes(goal.lastDeltaMinutes);
                const rank = String(rankById.get(goal.id) ?? 0).padStart(2, "0");
                const targetIso = isAchieved && goal.achievedAt ? goal.achievedAt : goal.predictedTimestamp;

                return (
                  <li key={goal.id} className="goal-list-item">
                    <button
                      type="button"
                      id={`goal-row-${goal.id}`}
                      className={`goal-row ${isAchieved ? "is-achieved" : isChanged ? "is-changed" : ""} ${isHorizonGoal ? "is-horizon" : ""}`}
                      onClick={(event) => openGoalModal(goal.id, event.currentTarget)}
                      aria-label={`${goal.title}, ${goal.domain}, ${pct.full}, ${isAchieved ? "achieved" : "predicted target"} ${formatTargetDateShort(targetIso)}${isHorizonGoal ? ", sets overall 100% end date" : ""}${isChanged ? `, changed ${delta.label} in latest update` : ", unchanged in latest update"}. Open details.`}
                    >
                      <div className="goal-row-top">
                        <div className="goal-title-wrap">
                          <span className="goal-index mono" aria-hidden="true">
                            {rank}
                          </span>
                          <span className="goal-title-block">
                            <span className="goal-title">{goal.title}</span>
                            <span className="goal-inline-tags">
                              <span className="goal-domain-tag mono">{goal.domain}</span>
                              {isHorizonGoal ? (
                                <span
                                  className="goal-horizon-tag mono"
                                  title="Latest target milestone — sets the overall 100% end date"
                                >
                                  100% END
                                </span>
                              ) : null}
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
                            </span>
                          </span>
                        </div>

                        <div className="goal-metrics mono">
                          <span className="goal-target">{formatTargetDateShort(targetIso)}</span>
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
                        <span className="row-tick" style={{ left: "25%" }} />
                        <span className="row-tick" style={{ left: "50%" }} />
                        <span className="row-tick" style={{ left: "75%" }} />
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
          )}
        </section>

        <footer className="site-footer mono">
          <span>
            Click any milestone for resolution criteria, chart &amp; cited audit diffs
          </span>
          <span className="footer-audit-meta">
            Audit #{dataset.dailyUpdateCount} · {formatTargetTimestampUtc(dataset.lastUpdated)}
          </span>
        </footer>
      </main>

      {selectedGoal ? (
        <GoalDetailModal
          goal={selectedGoal}
          nowMs={nowMs}
          isChanged={changedGoalIds.has(selectedGoal.id)}
          isHorizonGoal={completionTarget?.goal.id === selectedGoal.id}
          rank={rankById.get(selectedGoal.id) ?? 1}
          totalCount={dataset.goals.length}
          onSelectPrev={handleSelectPrevGoal}
          onSelectNext={handleSelectNextGoal}
          onClose={closeGoalModal}
        />
      ) : null}
    </div>
  );
}
