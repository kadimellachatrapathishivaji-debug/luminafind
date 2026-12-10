import React, { useMemo } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AgentLogEntry, AgentStage, ItemMatch, ItemReport } from '../types';

interface DetectiveWorkspaceProps {
  items: ItemReport[];
  matches: ItemMatch[];
  selectedMatchId: string | null;
  onSelectMatch: (matchId: string) => void;
  onStartVerification: (match: ItemMatch) => void;
  onMarkRecovered: (matchId: string) => void;
  agentLogs: AgentLogEntry[];
  isPipelineRunning: boolean;
}

const PIPELINE_STAGES = [
  {
    number: '01',
    stage: AgentStage.VISION_INTAKE,
    title: 'Vision & Intake Agent',
    summary:
      'Extracts structured JSON metadata (category, primary/secondary colors, brand/model cues, distinctive marks) and isolates 3 hidden verification traits.',
  },
  {
    number: '02',
    stage: AgentStage.SPATIO_TEMPORAL_MATCHER,
    title: 'Spatio-Temporal & Semantic Matcher',
    summary:
      'Computes a weighted score combining Gemini visual/semantic similarity (55%), Haversine spatial proximity (25%), and temporal plausibility (20%).',
  },
  {
    number: '03',
    stage: AgentStage.OWNERSHIP_VERIFICATION,
    title: 'Ownership Verification Agent',
    summary:
      'Synthesizes 3 zero-leakage blind challenge questions from the hidden verification traits and evaluates claimant responses with a calibrated verdict.',
  },
  {
    number: '04',
    stage: AgentStage.RECOVERY_NOTIFICATION,
    title: 'Recovery & Notification Agent',
    summary:
      'Advances item lifecycle (Reported → Matched → Pending Verification → Verified → Recovered), dispatches notifications, and builds a safe handoff plan.',
  },
];

export const DetectiveWorkspace: React.FC<DetectiveWorkspaceProps> = ({
  items,
  matches,
  selectedMatchId,
  onSelectMatch,
  onStartVerification,
  onMarkRecovered,
  agentLogs,
  isPipelineRunning,
}) => {
  const activeMatch = useMemo(() => {
    if (selectedMatchId) {
      const found = matches.find((m) => m.id === selectedMatchId);
      if (found) return found;
    }
    return matches[0] || null;
  }, [matches, selectedMatchId]);

  const lostItem = useMemo(
    () => items.find((i) => i.id === activeMatch?.lostItemId) || null,
    [items, activeMatch]
  );

  const foundItem = useMemo(
    () => items.find((i) => i.id === activeMatch?.foundItemId) || null,
    [items, activeMatch]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-14">
      {/* Section A: 4-Stage Agentic Detective Pipeline */}
      <section
        id="pipeline"
        aria-labelledby="pipeline-heading"
        className="space-y-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <h2
              id="pipeline-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50"
            >
              4-Agent Detective Workflow &amp; Reasoning Log
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300">
              Transparent step-by-step execution trace powered by Gemini 2.5 Flash structured JSON schemas.
            </p>
          </div>
          <div
            role="status"
            aria-live="polite"
            className="text-xs font-mono text-slate-700 dark:text-slate-300"
          >
            {isPipelineRunning
              ? 'Pipeline State: Executing multi-agent reasoning...'
              : `Pipeline State: All 4 agents synchronized (${agentLogs.length} events)`}
          </div>
        </div>

        {/* 4 Stage Architecture Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {PIPELINE_STAGES.map((stageInfo) => {
            const latestStageLog = agentLogs.find(
              (l) => l.stage === stageInfo.stage
            );
            return (
              <div
                key={stageInfo.number}
                className="liquid-glass rounded-2xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono text-sky-700 dark:text-sky-400">
                    <span>Stage {stageInfo.number}</span>
                    <span>{latestStageLog?.timestamp || 'Ready'}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-slate-50">
                    {stageInfo.title}
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {stageInfo.summary}
                  </p>
                </div>

                {latestStageLog && (
                  <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Latest Trace: {latestStageLog.headline}
                    </p>
                    {latestStageLog.metrics && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        {latestStageLog.metrics.map((m, idx) => (
                          <React.Fragment key={m.label}>
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span>
                              {m.label}: {m.value}
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Section B: Interactive Spatio-Temporal & Semantic Match Breakdown */}
      <section
        id="matches"
        aria-labelledby="matches-heading"
        className="space-y-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <h2
              id="matches-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50"
            >
              Interactive Match Breakdown Inspector
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300">
              Inspect why the Spatio-Temporal &amp; Semantic Matcher Agent correlated opposite-status reports.
            </p>
          </div>

          {/* Match Selector Segmented Buttons */}
          {matches.length > 0 && (
            <div
              role="group"
              aria-label="Select match pair to inspect"
              className="flex flex-wrap items-center gap-2"
            >
              {matches.map((m, index) => {
                const lItem = items.find((i) => i.id === m.lostItemId);
                const isSelected = activeMatch?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMatch(m.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'liquid-glass text-slate-800 dark:text-slate-200 hover:opacity-90'
                    }`}
                  >
                    Case 0{index + 1}: {lItem ? lItem.category : 'Match'} ({m.overallScore}%)
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeMatch ? (
          <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-8">
            {/* Top Banner: Composite Score + Detective Reasoning */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pb-6 border-b border-slate-200/70 dark:border-slate-800/80">
              <div className="lg:col-span-3 flex items-center gap-4">
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                    <circle
                      cx="40"
                      cy="40"
                      r="34"
                      fill="none"
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="6"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r="34"
                      fill="none"
                      stroke="currentColor"
                      className="text-sky-600 dark:text-sky-400"
                      strokeWidth="6"
                      strokeDasharray={`${(activeMatch.overallScore / 100) * 213.6} 213.6`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="absolute text-lg font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                    {activeMatch.overallScore}%
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                    Composite Score
                  </p>
                  <p className="text-base font-bold text-slate-950 dark:text-white">
                    {activeMatch.status}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    3-Vector Correlation
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-1.5">
                <h3 className="text-sm font-bold text-slate-950 dark:text-slate-100">
                  Why Gemini 2.5 Flash Flagged This Match
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeMatch.reasoning}
                </p>
              </div>

              <div className="lg:col-span-3 flex flex-col sm:flex-row lg:flex-col gap-2.5 justify-end">
                {activeMatch.status !== 'Recovered' && (
                  <button
                    type="button"
                    onClick={() => onStartVerification(activeMatch)}
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                  >
                    {activeMatch.status === 'Verified'
                      ? 'Open Safe Handoff Checklist'
                      : 'Claim & Verify Ownership'}
                  </button>
                )}
                {activeMatch.status === 'Verified' && (
                  <button
                    type="button"
                    onClick={() => onMarkRecovered(activeMatch.id)}
                    className="px-4 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 liquid-glass-subtle rounded-xl hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0 text-center"
                  >
                    Mark Case as Recovered
                  </button>
                )}
              </div>
            </div>

            {/* 3-Vector Scoring Breakdown Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Vector 1: Gemini Visual + Semantic Similarity */}
              <div className="p-5 rounded-2xl liquid-glass-subtle space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>Visual &amp; Semantic Score</span>
                  </span>
                  <span className="font-mono font-bold text-slate-950 dark:text-white">
                    {activeMatch.semanticScore} / 100
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-600 dark:bg-sky-400 rounded-full"
                    style={{ width: `${activeMatch.semanticScore}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  55% Pipeline Weight · Evaluates category alignment, primary/secondary color palette, brand/model cues, and physical geometry.
                </p>
              </div>

              {/* Vector 2: Spatial Haversine Proximity */}
              <div className="p-5 rounded-2xl liquid-glass-subtle space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>Haversine Spatial Score</span>
                  </span>
                  <span className="font-mono font-bold text-slate-950 dark:text-white">
                    {activeMatch.spatialScore} / 100 ({activeMatch.distanceKm} km)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 dark:bg-indigo-400 rounded-full"
                    style={{ width: `${activeMatch.spatialScore}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  25% Pipeline Weight · Great-circle distance of {activeMatch.distanceKm} km between lost and found coordinates.
                </p>
              </div>

              {/* Vector 3: Temporal Plausibility */}
              <div className="p-5 rounded-2xl liquid-glass-subtle space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>Temporal Plausibility</span>
                  </span>
                  <span className="font-mono font-bold text-slate-950 dark:text-white">
                    {activeMatch.temporalScore} / 100 (
                    {activeMatch.timeDeltaHours >= 0 ? '+' : ''}
                    {activeMatch.timeDeltaHours}h)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full"
                    style={{ width: `${activeMatch.temporalScore}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  20% Pipeline Weight · Found report timestamp occurs {activeMatch.timeDeltaHours >= 0 ? `${activeMatch.timeDeltaHours} hours after` : 'near'} the reported loss window.
                </p>
              </div>
            </div>

            {/* Side-by-Side Lost vs Found Comparison */}
            {lostItem && foundItem && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="p-5 rounded-2xl liquid-glass-subtle space-y-2">
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Lost Report
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>Reported by {lostItem.reporterName}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">
                      {lostItem.latitude.toFixed(4)}, {lostItem.longitude.toFixed(4)}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white">
                    {lostItem.title}
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {lostItem.description}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                    Location: {lostItem.locationName} · Colors: {lostItem.primaryColor} / {lostItem.secondaryColor}
                  </p>
                </div>

                <div className="p-5 rounded-2xl liquid-glass-subtle space-y-2">
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Found Report
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>Turned in by {foundItem.reporterName}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">
                      {foundItem.latitude.toFixed(4)}, {foundItem.longitude.toFixed(4)}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white">
                    {foundItem.title}
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {foundItem.description}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                    Location: {foundItem.locationName} · Private Verification Cues: 3 Vaulted in /item_secrets
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-600 dark:text-slate-400">
            Report an opposite-status item to trigger automatic Spatio-Temporal &amp; Semantic matching.
          </div>
        )}
      </section>
    </div>
  );
};
