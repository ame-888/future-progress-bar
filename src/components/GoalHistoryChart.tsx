"use client";

import { useState } from "react";
import {
  BASELINE_MS,
  formatDeltaMinutes,
  formatTargetDateShort,
  formatTargetTimestampUtc,
} from "@/lib/progress";
import type { Goal } from "@/lib/types";

type ChartMode = "target" | "progress";

interface GoalHistoryChartProps {
  goal: Goal;
  liveProgress01: number;
  nowMs: number;
  accent?: "blue" | "orange";
}

export function GoalHistoryChart({
  goal,
  liveProgress01,
  nowMs,
  accent = "blue",
}: GoalHistoryChartProps) {
  const [mode, setMode] = useState<ChartMode>("target");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const isOrange = accent === "orange";
  const palette = isOrange
    ? {
        deep: "#c2410c",
        bright: "#f97316",
        tip: "#ffedd5",
        halo: "rgba(249, 115, 22, 0.25)",
        label: "#fed7aa",
      }
    : {
        deep: "#0284c7",
        bright: "#38bdf8",
        tip: "#bae6fd",
        halo: "rgba(56, 189, 248, 0.22)",
        label: "#bae6fd",
      };

  const entries = goal.history;

  // Single-entry (initial baseline) trajectory visualization: 2000 -> Now -> Predicted Target
  if (entries.length < 2) {
    const entry = entries[0];
    const progressPct = Math.max(0, Math.min(100, liveProgress01 * 100));
    const svgWidth = 600;
    const svgHeight = 128;
    const padLeft = 24;
    const padRight = 24;
    const trackY = 58;
    const trackWidth = svgWidth - padLeft - padRight;
    const currentX = padLeft + (progressPct / 100) * trackWidth;
    const targetYear = new Date(Date.parse(goal.predictedTimestamp)).getUTCFullYear();
    const nowYear = new Date(nowMs).getUTCFullYear();

    return (
      <div className="chart-block">
        <div className="chart-header">
          <span className="section-label">TRAJECTORY &amp; FORECAST HISTORY</span>
          <span className="chart-caption-tag">Baseline Epoch</span>
        </div>

        <div className="chart-canvas">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="trajectory-svg"
            role="img"
            aria-label={`Timeline from 2000 to ${formatTargetDateShort(goal.predictedTimestamp)}, currently at ${progressPct.toFixed(2)}%`}
          >
            <defs>
              <linearGradient id={`traj-fill-${goal.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={palette.deep} stopOpacity="0.65" />
                <stop offset="85%" stopColor={palette.bright} stopOpacity="1" />
                <stop offset="100%" stopColor={palette.tip} stopOpacity="1" />
              </linearGradient>
              <filter id={`traj-glow-${goal.id}`} x="-30%" y="-80%" width="160%" height="260%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Full dashed future vector */}
            <line
              x1={padLeft}
              y1={trackY}
              x2={svgWidth - padRight}
              y2={trackY}
              stroke="rgba(148, 163, 184, 0.2)"
              strokeWidth="2"
              strokeDasharray="4 5"
            />

            {/* Elapsed progress vector */}
            <line
              x1={padLeft}
              y1={trackY}
              x2={currentX}
              y2={trackY}
              stroke={`url(#traj-fill-${goal.id})`}
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Baseline node (2000) */}
            <circle cx={padLeft} cy={trackY} r="4" fill="#0d131d" stroke="#64748b" strokeWidth="1.5" />
            <text x={padLeft} y={trackY + 26} className="svg-axis-label" textAnchor="start">
              2000
            </text>
            <text x={padLeft} y={trackY + 41} className="svg-axis-sub" textAnchor="start">
              0% baseline
            </text>

            {/* Current live anchor node */}
            <circle
              cx={currentX}
              cy={trackY}
              r="7"
              fill={palette.halo}
              filter={`url(#traj-glow-${goal.id})`}
            />
            <circle cx={currentX} cy={trackY} r="4.5" fill={palette.tip} stroke={palette.bright} strokeWidth="2" />
            <text
              x={Math.min(Math.max(currentX, padLeft + 52), svgWidth - padRight - 52)}
              y={trackY - 18}
              className="svg-highlight-label"
              style={{ fill: palette.label }}
              textAnchor="middle"
            >
              {nowYear} · {progressPct.toFixed(2)}%
            </text>

            {/* Target node (100%) */}
            <circle
              cx={svgWidth - padRight}
              cy={trackY}
              r="4.5"
              fill="#0d131d"
              stroke={palette.bright}
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
            <text x={svgWidth - padRight} y={trackY + 26} className="svg-axis-label" textAnchor="end">
              {targetYear}
            </text>
            <text x={svgWidth - padRight} y={trackY + 41} className="svg-axis-sub" textAnchor="end">
              100% target
            </text>
          </svg>
        </div>

        <p className="chart-note">
          Initial baseline anchored on {formatTargetTimestampUtc(entry.recordedAt)}. Daily forecast shifts and progress history will plot as a live time-series chart once subsequent updates are recorded.
        </p>
      </div>
    );
  }

  // Multi-point interactive history SVG chart
  const svgWidth = 600;
  const svgHeight = 188;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const times = entries.map((e) => Date.parse(e.recordedAt));
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const timeSpan = Math.max(maxTime - minTime, 1);

  const values =
    mode === "target"
      ? entries.map((e) => 2000 + (Date.parse(e.predictedTimestamp) - BASELINE_MS) / (365.2425 * 86_400_000))
      : entries.map((e) => e.progressPercent);

  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const spread = rawMax - rawMin;
  const yPad = spread < 0.05 ? (mode === "target" ? 0.5 : 0.25) : spread * 0.22;
  const minY = mode === "progress" ? Math.max(0, rawMin - yPad) : rawMin - yPad;
  const maxY = mode === "progress" ? Math.min(100, rawMax + yPad) : rawMax + yPad;
  const ySpan = Math.max(maxY - minY, 0.001);

  const points = entries.map((entry, idx) => {
    const x = padLeft + ((times[idx] - minTime) / timeSpan) * plotWidth;
    const y = padTop + (1 - (values[idx] - minY) / ySpan) * plotHeight;
    return { x, y, entry, value: values[idx] };
  });

  const linePath = points.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(padTop + plotHeight).toFixed(2)} L ${points[0].x.toFixed(2)} ${(padTop + plotHeight).toFixed(2)} Z`;

  const selectedIndex = activeIndex ?? points.length - 1;
  const selected = points[selectedIndex];
  const selectedDelta = formatDeltaMinutes(selected.entry.deltaMinutes);

  const yTicks = [minY, minY + ySpan / 2, maxY];

  return (
    <div className="chart-block">
      <div className="chart-header">
        <span className="section-label">FORECAST HISTORY ({entries.length} SNAPSHOTS)</span>
        <div className="chart-toggle" role="tablist" aria-label="Chart metric">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "target"}
            className={`chart-toggle-btn ${mode === "target" ? "is-active" : ""} ${isOrange ? "is-orange" : ""}`}
            onClick={() => setMode("target")}
          >
            Target Date
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "progress"}
            className={`chart-toggle-btn ${mode === "progress" ? "is-active" : ""} ${isOrange ? "is-orange" : ""}`}
            onClick={() => setMode("progress")}
          >
            Progress %
          </button>
        </div>
      </div>

      <div className="chart-readout-bar">
        <span className="mono">{formatTargetDateShort(selected.entry.recordedAt)}</span>
        <span className="chart-readout-sep" aria-hidden="true">/</span>
        <span className="mono chart-readout-val">
          {mode === "target"
            ? formatTargetTimestampUtc(selected.entry.predictedTimestamp)
            : `${selected.entry.progressPercent.toFixed(4)}%`}
        </span>
        <span className={`delta-chip delta-${selectedDelta.direction}`}>{selectedDelta.shortLabel}</span>
      </div>

      <div className="chart-canvas">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="history-svg"
          role="img"
          aria-label={`Historical ${mode === "target" ? "predicted target year" : "progress percentage"} chart`}
        >
          <defs>
            <linearGradient id={`hist-area-${goal.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.bright} stopOpacity="0.28" />
              <stop offset="100%" stopColor={palette.bright} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal reference ticks */}
          {yTicks.map((tickVal, idx) => {
            const y = padTop + (1 - (tickVal - minY) / ySpan) * plotHeight;
            const formatted = mode === "target" ? tickVal.toFixed(1) : `${tickVal.toFixed(2)}%`;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="rgba(255, 255, 255, 0.06)"
                  strokeWidth="1"
                />
                <text x={padLeft - 8} y={y + 3.5} className="svg-axis-sub" textAnchor="end">
                  {formatted}
                </text>
              </g>
            );
          })}

          {/* Area fill & line */}
          <path d={areaPath} fill={`url(#hist-area-${goal.id})`} />
          <path d={linePath} fill="none" stroke={palette.bright} strokeWidth="2.2" strokeLinejoin="round" />

          {/* Interactive nodes */}
          {points.map((point, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <g key={point.entry.recordedAt}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={isSelected ? 5 : 3.2}
                  fill={isSelected ? palette.tip : "#0a1019"}
                  stroke={palette.bright}
                  strokeWidth={isSelected ? 2 : 1.5}
                />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="14"
                  fill="transparent"
                  className="svg-hit-target"
                  tabIndex={0}
                  aria-label={`Snapshot ${formatTargetDateShort(point.entry.recordedAt)}: target ${formatTargetDateShort(point.entry.predictedTimestamp)}, progress ${point.entry.progressPercent.toFixed(2)}%`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                />
              </g>
            );
          })}

          {/* X-axis start and end labels */}
          <text x={padLeft} y={svgHeight - 10} className="svg-axis-sub" textAnchor="start">
            {formatTargetDateShort(entries[0].recordedAt)}
          </text>
          <text x={svgWidth - padRight} y={svgHeight - 10} className="svg-axis-sub" textAnchor="end">
            {formatTargetDateShort(entries[entries.length - 1].recordedAt)}
          </text>
        </svg>
      </div>
    </div>
  );
}
