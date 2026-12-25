"use client";

import { useEffect, useRef } from "react";
import {
  calculateGoalProgress,
  formatDeltaMinutes,
  formatPercentParts,
  formatRemainingDuration,
  formatTargetDateShort,
  formatTargetTimestampUtc,
} from "@/lib/progress";
import type { Goal } from "@/lib/types";
import { GoalHistoryChart } from "./GoalHistoryChart";

interface GoalDetailModalProps {
  goal: Goal;
  nowMs: number;
  isChanged: boolean;
  onClose: () => void;
}

export function GoalDetailModal({ goal, nowMs, isChanged, onClose }: GoalDetailModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const progress01 = calculateGoalProgress(goal, nowMs);
  const percent = formatPercentParts(progress01, 6);
  const remaining = formatRemainingDuration(goal, nowMs);
  const delta = formatDeltaMinutes(goal.lastDeltaMinutes);
  const latestEntry = goal.history[goal.history.length - 1];
  const isAchieved = goal.status === "achieved" || goal.achievedAt !== null;
  const showChangedAccent = !isAchieved && isChanged;

  // Pair each history entry with its chronological predecessor so exact before -> after diffs are visible
  const reverseHistoryWithPrev = [...goal.history]
    .map((entry, idx) => ({
      entry,
      prevEntry: idx > 0 ? goal.history[idx - 1] : null,
    }))
    .reverse();

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`modal-panel ${showChangedAccent ? "is-changed" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-modal-title"
        id={`goal-modal-${goal.id}`}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-eyebrow">
              <span>{goal.domain}</span>
              <span className="eyebrow-dot" aria-hidden="true">·</span>
              <span
                className={
                  isAchieved
                    ? "status-achieved"
                    : showChangedAccent
                      ? "status-changed"
                      : "status-active"
                }
              >
                {isAchieved
                  ? "Achieved & Locked"
                  : showChangedAccent
                    ? "Changed in Latest Update"
                    : "Unchanged in Latest Update"}
              </span>
            </div>
            <h2 id="goal-modal-title" className="modal-title">
              {goal.title}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close goal details"
            id="goal-modal-close"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path
                d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="modal-body">
          {/* Live Progress Readout */}
          <div className="modal-progress-section">
            <div className="modal-progress-top">
              <div className="modal-percent mono" aria-label={`Current progress ${percent.full}`}>
                <span className="pct-major">{percent.major}</span>
                <span className="pct-minor">{percent.minor}%</span>
              </div>
              <div className="modal-remaining mono">{remaining}</div>
            </div>
            <div
              className="progress-track progress-track-modal"
              role="progressbar"
              aria-label={`${goal.title} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Number((progress01 * 100).toFixed(2))}
            >
              <div
                className={`progress-fill ${isAchieved ? "is-achieved" : showChangedAccent ? "is-changed" : ""}`}
                style={{ width: `${progress01 * 100}%` }}
              />
            </div>
          </div>

          {/* 3-Column Forecast Telemetry Strip */}
          <dl className="telemetry-strip">
            <div className="telemetry-item">
              <dt>{isAchieved ? "Achieved Timestamp (UTC)" : "Predicted Target (UTC)"}</dt>
              <dd className="mono">
                {formatTargetTimestampUtc(isAchieved && goal.achievedAt ? goal.achievedAt : goal.predictedTimestamp)}
              </dd>
            </div>
            <div className="telemetry-item">
              <dt>Recent Shift</dt>
              <dd className={`mono delta-text-${delta.direction}`}>{delta.label}</dd>
            </div>
            <div className="telemetry-item">
              <dt>Last Shifted</dt>
              <dd className="mono">{formatTargetDateShort(latestEntry.recordedAt)}</dd>
            </div>
          </dl>

          {/* 100% Resolution Criterion */}
          <section className="detail-section">
            <h3 className="section-label">100% RESOLUTION CRITERION</h3>
            <div className={`criterion-box ${showChangedAccent ? "is-changed" : ""}`}>
              <p>{goal.resolutionCriterion}</p>
            </div>
          </section>

          {/* Current Rationale */}
          <section className="detail-section">
            <h3 className="section-label">CURRENT RATIONALE</h3>
            <p className="rationale-copy">{goal.currentRationale}</p>
          </section>

          {/* Trajectory / History Chart */}
          <section className="detail-section">
            <GoalHistoryChart
              goal={goal}
              liveProgress01={progress01}
              nowMs={nowMs}
              accent={showChangedAccent ? "orange" : "blue"}
            />
          </section>

          {/* Chronological Update Log */}
          <section className="detail-section">
            <h3 className="section-label">UPDATE LOG</h3>
            <ol className="history-log">
              {reverseHistoryWithPrev.map(({ entry, prevEntry }, idx) => {
                const entryDelta = formatDeltaMinutes(entry.deltaMinutes);
                const pctDiff =
                  prevEntry !== null ? entry.progressPercent - prevEntry.progressPercent : null;

                return (
                  <li key={`${entry.recordedAt}-${idx}`} className="history-entry">
                    <div className="history-entry-meta">
                      <span className="mono history-recorded">{formatTargetTimestampUtc(entry.recordedAt)}</span>
                      <span className={`mono delta-chip delta-${entryDelta.direction}`}>
                        {entryDelta.shortLabel}
                      </span>
                      {pctDiff !== null && Math.abs(pctDiff) >= 0.0001 ? (
                        <span className="mono history-pct-shift">
                          {pctDiff >= 0 ? "+" : ""}
                          {pctDiff.toFixed(4)}%
                        </span>
                      ) : null}
                    </div>
                    <div className="history-target-diff mono">
                      {prevEntry ? (
                        <>
                          <span>{formatTargetTimestampUtc(prevEntry.predictedTimestamp)}</span>
                          <span className="diff-arrow" aria-hidden="true">→</span>
                          <span className="diff-after">{formatTargetTimestampUtc(entry.predictedTimestamp)}</span>
                        </>
                      ) : (
                        <span>Baseline target: {formatTargetTimestampUtc(entry.predictedTimestamp)}</span>
                      )}
                    </div>
                    <p className="history-summary">{entry.summary}</p>
                    {entry.sources && entry.sources.length > 0 && (
                      <div className="history-sources">
                        {entry.sources.map((src, sIdx) =>
                          src.url ? (
                            <a
                              key={`${src.title}-${sIdx}`}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="source-link"
                            >
                              <span>{src.title}</span>
                              {src.date ? <span className="source-date mono">{src.date}</span> : null}
                            </a>
                          ) : (
                            <span key={`${src.title}-${sIdx}`} className="source-link is-plain">
                              {src.title}
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
