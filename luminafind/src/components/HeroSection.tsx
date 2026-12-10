import React, { useState } from 'react';
import {
  Compass,
  LogIn,
  LogOut,
  Moon,
  Sun,
  UserCheck,
} from 'lucide-react';
import { AgentLogEntry, ItemMatch, ItemReport, UserProfile } from '../types';
import { HERO_SHOWCASE_IMAGE } from '../utils/seedData';

interface HeroSectionProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: UserProfile | null;
  effectiveUser: UserProfile;
  isLiveAuthenticated: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenReportModal: (defaultType?: 'lost' | 'found') => void;
  onOpenCommunityLounge: () => void;
  items: ItemReport[];
  matches: ItemMatch[];
  latestLogs: AgentLogEntry[];
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  theme,
  onToggleTheme,
  user,
  effectiveUser,
  isLiveAuthenticated,
  authError,
  onSignIn,
  onSignOut,
  onOpenReportModal,
  onOpenCommunityLounge,
  items,
  matches,
  latestLogs,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const verifiedOrMatchedCount = matches.length;
  const recoveredCount = items.filter((i) => i.status === 'Recovered').length;
  const vaultedCuesCount = items.reduce(
    (acc, item) =>
      acc +
      (item.type === 'found'
        ? item.verificationTraits?.length || item.finderQuestions?.length || 0
        : 0),
    0
  );
  const avgConfidence =
    matches.length > 0
      ? Math.round(
          matches.reduce((acc, m) => acc + m.overallScore, 0) / matches.length
        )
      : 0;

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 pb-12 space-y-8"
    >
      {/* Workspace Utility Toolbar (below header per Top Bar Contract) */}
      <div className="liquid-glass-subtle rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-slate-300">
          <span className="font-medium text-slate-900 dark:text-slate-100">
            Database Status:
          </span>
          <span>
            {isLiveAuthenticated
              ? `Cloud Firestore Connected (${user?.email || user?.displayName})`
              : 'Sign in with Google to sync reports to Cloud Firestore'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">Model: gemini-2.5-flash</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Light / Dark Liquid Glass Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'light'
                ? 'Switch to Dark Liquid Glass theme'
                : 'Switch to Light Liquid Glass theme'
            }
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl liquid-glass text-xs font-medium text-slate-900 dark:text-slate-100 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
                <span>Dark Glass</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Light Glass</span>
              </>
            )}
          </button>

          {/* Firebase Google Sign-In / Investigator Profile */}
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl liquid-glass text-xs font-medium text-slate-900 dark:text-slate-100">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <UserCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                )}
                <span className="truncate max-w-[140px]">{user.displayName}</span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out of Google account"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl liquid-glass text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Quick-Jump Navigation (visible on viewports < 768px) */}
      <nav
        aria-label="Mobile Section Navigation"
        className="flex md:hidden items-center justify-between gap-2 px-4 py-2.5 rounded-xl liquid-glass-subtle text-xs font-medium text-slate-800 dark:text-slate-200 overflow-x-auto"
      >
        <a href="#feed" className="whitespace-nowrap shrink-0 hover:underline">
          Live Feed
        </a>
        <span aria-hidden="true">·</span>
        <a href="#community" className="whitespace-nowrap shrink-0 hover:underline">
          Finder Lounge
        </a>
        <span aria-hidden="true">·</span>
        <a href="#pipeline" className="whitespace-nowrap shrink-0 hover:underline">
          4-Agent Pipeline
        </a>
        <span aria-hidden="true">·</span>
        <a href="#matches" className="whitespace-nowrap shrink-0 hover:underline">
          Match Breakdown
        </a>
        <span aria-hidden="true">·</span>
        <a href="#dashboard" className="whitespace-nowrap shrink-0 hover:underline">
          My Dashboard
        </a>
      </nav>

      {authError && (
        <div
          role="status"
          aria-live="polite"
          className="liquid-glass rounded-xl px-4 py-3 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-4"
        >
          <span>
            Google Sign-In note: {authError} Continuing seamlessly with active investigator profile ({effectiveUser.displayName}).
          </span>
        </div>
      )}

      {/* 2-Column Hero Split with Equal Height Stretch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Column: Editorial Value Proposition & Actions */}
        <div className="lg:col-span-7 liquid-glass rounded-3xl p-8 sm:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-5">
            <p className="text-xs sm:text-sm font-medium text-sky-800 dark:text-sky-300 tracking-wide">
              4-Stage Autonomous Lost &amp; Found Detective Pipeline
            </p>
            <h1
              id="hero-heading"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-slate-50 leading-[1.12] [text-wrap:balance]"
            >
              Upload found item photos, ask hidden details, and reunite belongings safely.
            </h1>
            <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl">
              Upload photos of items you found, set detail questions that claimants must answer to verify ownership, and interact live in our Discord-style Finder Lounge channels.
            </p>
          </div>

          <div className="space-y-6 pt-2">
            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onOpenReportModal('found')}
                className="px-5 py-3 text-sm font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
              >
                Upload Found Item Photo
              </button>
              <button
                type="button"
                onClick={() => onOpenReportModal('lost')}
                className="px-5 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 liquid-glass rounded-xl hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
              >
                Report Lost Item
              </button>
              <button
                type="button"
                onClick={onOpenCommunityLounge}
                className="px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
              >
                Open Finder Lounge Channels →
              </button>
            </div>

            <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span>Stage 1: Vision &amp; Intake</span>
              <span aria-hidden="true">·</span>
              <span>Stage 2: Spatio-Temporal Matcher</span>
              <span aria-hidden="true">·</span>
              <span>Stage 3: Blind Detail Verification</span>
              <span aria-hidden="true">·</span>
              <span>Stage 4: Safe Recovery Handoff</span>
            </div>
          </div>
        </div>

        {/* Right Column: Live Agent Activity & Optical Showcase */}
        <div className="lg:col-span-5 liquid-glass rounded-3xl overflow-hidden flex flex-col justify-between">
          <div className="relative h-52 sm:h-56 w-full overflow-hidden bg-slate-200/60 dark:bg-slate-900/60">
            {!heroImgFailed ? (
              <img
                src={HERO_SHOWCASE_IMAGE}
                alt="Frosted optical glass lens and precision anodized aluminum compass refracting caustic light"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-sky-100 via-slate-100 to-indigo-100 dark:from-slate-900 dark:via-sky-950 dark:to-slate-900">
                <Compass className="w-10 h-10 text-sky-600 dark:text-sky-400 mb-2" aria-hidden="true" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  LuminaFind Spatio-Temporal Optical Engine
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent flex items-end p-5">
              <div className="text-white space-y-1">
                <p className="text-xs font-mono text-sky-300">
                  Active Detective Telemetry · Annamacharya College, Boyanapalli
                </p>
                <p className="text-sm font-semibold">
                  Real-Time Multimodal &amp; Haversine Verification
                </p>
              </div>
            </div>
          </div>

          <div
            className="p-6 space-y-4 flex-1 flex flex-col justify-between"
            aria-live="polite"
          >
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Recent Detective Pipeline Trace
              </span>
              <span className="font-mono">{latestLogs.length} stages logged</span>
            </div>

            {latestLogs.length === 0 ? (
              <div className="p-4 rounded-xl liquid-glass-subtle text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                No agent pipeline runs logged yet. Upload a found item photo or report a lost item to watch live Stage 1–4 Gemini 2.5 Flash reasoning appear here in real time.
              </div>
            ) : (
              <div className="space-y-3">
                {latestLogs.slice(0, 3).map((log, index) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl liquid-glass-subtle space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        0{index + 1}. {log.stage}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {log.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                      {log.headline} — {log.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Quantitative Proof Strip Below Hero Split */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="liquid-glass rounded-2xl p-5 space-y-1">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Active Case Reports
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
            {items.length} Reports
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Real community lost &amp; found items
          </p>
        </div>

        <div className="liquid-glass rounded-2xl p-5 space-y-1">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            AI-Correlated Matches
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
            {verifiedOrMatchedCount} Matched Pairs
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Semantic + Haversine + Temporal
          </p>
        </div>

        <div className="liquid-glass rounded-2xl p-5 space-y-1">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Mean Match Confidence
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
            {matches.length > 0 ? `${avgConfidence}% Score` : '0% Score'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Weighted 3-vector similarity
          </p>
        </div>

        <div className="liquid-glass rounded-2xl p-5 space-y-1">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Blind Trait Protection
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
            {vaultedCuesCount} Vaulted Cues
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {recoveredCount} cases closed &amp; recovered
          </p>
        </div>
      </div>
    </section>
  );
};
