import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Compass,
  LogIn,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { AgentLogEntry, ItemMatch, ItemReport, UserProfile } from '../types';
import { HERO_SHOWCASE_IMAGE } from '../utils/seedData';

export type WorkspacePageId =
  | 'intro'
  | 'feed'
  | 'community'
  | 'pipeline'
  | 'dashboard';

interface IntroLandingPageProps {
  user: UserProfile | null;
  effectiveUser: UserProfile;
  isLiveAuthenticated: boolean;
  onSignIn: () => void;
  onNavigatePage: (pageId: WorkspacePageId) => void;
  onOpenReportModal: (defaultType?: 'lost' | 'found') => void;
  items: ItemReport[];
  matches: ItemMatch[];
  latestLogs: AgentLogEntry[];
}

interface DetectiveScrollStep {
  stepNumber: string;
  stageBadge: string;
  title: string;
  headline: string;
  description: string;
  telemetryLine: string;
  ctaLabel: string;
  targetPage: WorkspacePageId;
  openReportType?: 'lost' | 'found';
  visualSpec: {
    leftLabel: string;
    leftValue: string;
    middleLabel: string;
    middleValue: string;
    rightLabel: string;
    rightValue: string;
    highlightNote: string;
  };
}

const DETECTIVE_SCROLL_STEPS: DetectiveScrollStep[] = [
  {
    stepNumber: '01',
    stageBadge: 'Stage 01 · Multimodal Intake',
    title: 'Vision & Intake Agent',
    headline:
      'Upload a photo of a found or lost belonging—Gemini 2.5 Flash extracts structured physical cues and vaults 3 secret verification traits.',
    description:
      'When you submit an item photo and location, Stage 01 inspects geometry, materials, primary and secondary color palettes, brand markings, and micro-wear. For found items, 3 private verification traits are isolated in /item_secrets so only the true owner can answer them.',
    telemetryLine:
      'Model: gemini-2.5-flash · Output: Structured JSON Schema · Vault: /item_secrets',
    ctaLabel: 'Upload Found Item Photo',
    targetPage: 'feed',
    openReportType: 'found',
    visualSpec: {
      leftLabel: 'Extracted Category',
      leftValue: 'Timepieces / Audio / Bags / Keys',
      middleLabel: 'Color & Material Cues',
      middleValue: 'Primary + Secondary Finish',
      rightLabel: 'Private Owner Cues',
      rightValue: '3 Vaulted in /item_secrets',
      highlightNote:
        'Finders can also add their own custom detail questions that claimants must answer to prove ownership.',
    },
  },
  {
    stepNumber: '02',
    stageBadge: 'Stage 02 · 3-Vector Correlation',
    title: 'Spatio-Temporal & Semantic Matcher Agent',
    headline:
      'Automatically cross-examines opposite-status Lost & Found reports across visual semantics, Haversine distance, and time windows.',
    description:
      'Every new report is scored against opposite-status candidates using a calibrated 3-vector formula: 55% Gemini visual & semantic similarity, 25% Haversine great-circle proximity between coordinates, and 20% temporal plausibility.',
    telemetryLine:
      '55% Semantic Similarity · 25% Haversine Proximity · 20% Temporal Window',
    ctaLabel: 'Inspect Match Breakdown Page →',
    targetPage: 'pipeline',
    visualSpec: {
      leftLabel: 'Visual & Semantic Weight',
      leftValue: '55% Pipeline Weight',
      middleLabel: 'Haversine Spatial Weight',
      middleValue: '25% Great-Circle Distance',
      rightLabel: 'Temporal Plausibility',
      rightValue: '20% Timestamp Delta',
      highlightNote:
        'Each flagged match includes a transparent detective breakdown explaining why Gemini correlated the pair.',
    },
  },
  {
    stepNumber: '03',
    stageBadge: 'Stage 03 · Zero-Leakage Challenge',
    title: 'Ownership Verification Agent',
    headline:
      'Claimants answer blind challenge questions derived from the finder’s hidden item details—preventing false claims.',
    description:
      'When someone claims a found belonging, Stage 03 presents 3 blind verification questions without leaking the underlying traits. Gemini evaluates the claimant’s answers against the finder’s private cues and returns a calibrated verdict with confidence reasoning.',
    telemetryLine:
      'Blind Challenge Q&A · Zero Secret Leakage · Calibrated Confidence Verdict',
    ctaLabel: 'Browse Live Feed to Claim Items →',
    targetPage: 'feed',
    visualSpec: {
      leftLabel: 'Challenge Format',
      leftValue: '3 Blind Detail Questions',
      middleLabel: 'Verification Threshold',
      middleValue: '≥ 70% Calibrated Confidence',
      rightLabel: 'Security Guarantee',
      rightValue: 'Zero Trait Leakage',
      highlightNote:
        'Both AI-synthesized prompts and finder-written verification questions are supported.',
    },
  },
  {
    stepNumber: '04',
    stageBadge: 'Stage 04 · Safe Handoff & Community Channels',
    title: 'Recovery & Notification Agent + Finder Lounge',
    headline:
      'Advances item status through recovery, generates a 4-step public handoff plan, and connects users in Discord-style Finder Lounge channels.',
    description:
      'Verified claims automatically transition from Reported → Matched → Pending Verification → Verified → Recovered, dispatch real-time notifications, and produce a safe public meeting checklist. Users can also drop found item photos and chat live in dedicated Finder Lounge channels.',
    telemetryLine:
      '5-Stage Lifecycle State Machine · Safe Handoff Checklist · Live Finder Channels',
    ctaLabel: 'Open Community Finder Lounge →',
    targetPage: 'community',
    visualSpec: {
      leftLabel: 'Lifecycle Progression',
      leftValue: 'Reported → Verified → Recovered',
      middleLabel: 'Community Interaction',
      middleValue: '5 Live Finder Channels',
      rightLabel: 'Safety Protocol',
      rightValue: '4-Step Public Handoff Plan',
      highlightNote:
        'Drop photos of found items directly in #found-item-photo-drops and ask verification details in real time.',
    },
  },
];

export const IntroLandingPage: React.FC<IntroLandingPageProps> = ({
  user,
  effectiveUser,
  isLiveAuthenticated,
  onSignIn,
  onNavigatePage,
  onOpenReportModal,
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

  const scrollToStory = () => {
    document
      .getElementById('detective-scroll-story')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToLoginGate = () => {
    document
      .getElementById('intro-login-gate')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 pb-20 space-y-20">
      {/* 1. Hero Section */}
      <section aria-labelledby="intro-hero-heading" className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Value Proposition & Primary Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 liquid-glass rounded-3xl p-8 sm:p-10 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-5">
              <p className="text-xs sm:text-sm font-medium text-sky-800 dark:text-sky-300 tracking-wide">
                4-Stage Autonomous Lost &amp; Found Detective Platform
              </p>
              <h1
                id="intro-hero-heading"
                className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-slate-50 leading-[1.12] [text-wrap:balance]"
              >
                Upload found item photos, verify hidden owner details, and reunite belongings safely.
              </h1>
              <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl">
                Scroll down to watch how our 4-agent Gemini 2.5 Flash detective workflow analyzes photos, correlates Haversine coordinates, verifies true ownership through blind detail questions, and connects finders in live community channels.
              </p>
            </div>

            <div className="space-y-6 pt-2">
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={scrollToStory}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                >
                  <span>Scroll Detective Story</span>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('feed')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 liquid-glass rounded-xl hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                >
                  <span>Open Live Feed</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={scrollToLoginGate}
                  className="px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                >
                  {user ? 'Launch Workspace ↓' : 'Sign In at Bottom ↓'}
                </button>
              </div>

              <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                <span>01. Vision &amp; Intake</span>
                <span aria-hidden="true">·</span>
                <span>02. Spatio-Temporal Matcher</span>
                <span aria-hidden="true">·</span>
                <span>03. Blind Detail Verification</span>
                <span aria-hidden="true">·</span>
                <span>04. Safe Recovery &amp; Lounge</span>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Optical Showcase & Live Detective Telemetry */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 liquid-glass rounded-3xl overflow-hidden flex flex-col justify-between"
          >
            <div className="relative h-56 sm:h-60 w-full overflow-hidden bg-slate-200/60 dark:bg-slate-900/60">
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
                  <Compass
                    className="w-10 h-10 text-sky-600 dark:text-sky-400 mb-2"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    LuminaFind Spatio-Temporal Optical Engine
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent flex items-end p-5">
                <div className="text-white space-y-1">
                  <p className="text-xs font-mono text-sky-300">
                    Active Detective Telemetry · Aurora Liquid Glass UI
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
                  Live Detective Pipeline Status
                </span>
                <span className="font-mono">{latestLogs.length} stages logged</span>
              </div>

              {latestLogs.length === 0 ? (
                <div className="p-4 rounded-xl liquid-glass-subtle text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Workspace starts fresh with zero fake data. Scroll through the 4 detective stages below or sign in to upload your first real item report.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {latestLogs.slice(0, 2).map((log, index) => (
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
                        {log.headline}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>
                  {isLiveAuthenticated
                    ? `Cloud Firestore Synced (${user?.displayName})`
                    : `Browsing as ${effectiveUser.displayName}`}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenReportModal('found')}
                  className="font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  + Report Item
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Quantitative Proof Strip */}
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

      {/* 2. Scrollytelling 4-Stage Detective Activity Sequence */}
      <section
        id="detective-scroll-story"
        aria-labelledby="scroll-story-heading"
        className="space-y-12 pt-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl space-y-3"
        >
          <p className="text-xs sm:text-sm font-mono text-sky-800 dark:text-sky-300">
            Interactive Scroll Walkthrough · Step-by-Step Detective Activity
          </p>
          <h2
            id="scroll-story-heading"
            className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-slate-50 [text-wrap:balance]"
          >
            Scroll through every stage of the autonomous Lost &amp; Found Detective workflow.
          </h2>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
            Each stage below reveals how LuminaFind processes your report from initial photo upload to blind ownership verification and safe handoff.
          </p>
        </motion.div>

        <div className="relative space-y-12">
          {DETECTIVE_SCROLL_STEPS.map((step, index) => (
            <motion.article
              key={step.stepNumber}
              initial={{ opacity: 0, y: 44, scale: 0.98 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: false, amount: 0.22 }}
              transition={{
                duration: 0.52,
                delay: index * 0.04,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="liquid-glass rounded-3xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              {/* Left Narrative Column */}
              <div className="lg:col-span-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400">
                  <span className="font-bold">STEP {step.stepNumber} OF 04</span>
                  <span aria-hidden="true">·</span>
                  <span>{step.stageBadge}</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50 [text-wrap:balance]">
                  {step.stepNumber}. {step.title}
                </h3>

                <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {step.headline}
                </p>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {step.description}
                </p>

                <p className="text-xs font-mono text-slate-600 dark:text-slate-400 pt-1">
                  {step.telemetryLine}
                </p>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (step.openReportType) {
                        onOpenReportModal(step.openReportType);
                      } else {
                        onNavigatePage(step.targetPage);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 liquid-glass-subtle rounded-xl hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                  >
                    <span>{step.ctaLabel}</span>
                  </button>
                </div>
              </div>

              {/* Right Interactive Stage Telemetry Preview Card */}
              <div className="lg:col-span-6 liquid-glass-subtle rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800/80 pb-3 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Stage {step.stepNumber} Detective Activity Inspector
                  </span>
                  <span className="font-mono text-sky-700 dark:text-sky-400">
                    Active Pipeline Node
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 space-y-1">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {step.visualSpec.leftLabel}
                    </p>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {step.visualSpec.leftValue}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 space-y-1">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {step.visualSpec.middleLabel}
                    </p>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {step.visualSpec.middleValue}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 space-y-1">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {step.visualSpec.rightLabel}
                    </p>
                    <p className="text-xs font-bold text-sky-700 dark:text-sky-400">
                      {step.visualSpec.rightValue}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/50 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800/70 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {step.visualSpec.highlightNote}
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* 3. Bottom Login & Dedicated Section Navigation Portal */}
      <motion.section
        id="intro-login-gate"
        aria-labelledby="login-gate-heading"
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false, amount: 0.25 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="liquid-glass rounded-3xl p-8 sm:p-12 space-y-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs sm:text-sm font-mono text-sky-800 dark:text-sky-300">
              {user
                ? 'Authenticated Investigator Session · Cloud Firestore Active'
                : 'Step 05 · Authenticate & Enter Detective Workspace'}
            </p>
            <h2
              id="login-gate-heading"
              className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-slate-50 [text-wrap:balance]"
            >
              {user
                ? `Welcome, ${user.displayName}. Choose a section below to begin.`
                : 'Sign in with Google to report lost or found items and verify ownership.'}
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl">
              {user
                ? 'Your reports, uploaded found-item photos, blind verification challenges, and Finder Lounge posts are synced live with Cloud Firestore.'
                : 'Authenticate with your Google account to sync reports and photos to Cloud Firestore, or jump directly into any dedicated section from the menu below.'}
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3.5 justify-end">
            {!user ? (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 text-sm sm:text-base font-bold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
              >
                <LogIn className="w-5 h-5" aria-hidden="true" />
                <span>Sign in with Google</span>
              </button>
            ) : (
              <div className="p-4 rounded-2xl liquid-glass-subtle flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <UserCheck
                      className="w-6 h-6 text-sky-600 dark:text-sky-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                      {user.email || 'Google Verified Investigator'}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                  Connected
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigatePage('feed')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl liquid-glass-subtle text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>
                {user
                  ? 'Enter Live Lost & Found Feed →'
                  : 'Continue to Live Feed as Guest →'}
              </span>
            </button>
          </div>
        </div>

        {/* Dedicated Section Page Directory Cards */}
        <div className="pt-6 border-t border-slate-200/70 dark:border-slate-800/80 space-y-4">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Dedicated Section Pages (Open any page from here or the top navigation menu):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onNavigatePage('feed')}
              className="text-left p-5 rounded-2xl liquid-glass-subtle glass-hover-lift space-y-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <div className="flex items-center justify-between text-xs font-mono text-sky-700 dark:text-sky-400">
                <span>Page 01</span>
                <Search className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-slate-950 dark:text-white">
                Live Feed Gallery
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Browse uploaded photos of found items, filter by category, or claim your lost belonging.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigatePage('community')}
              className="text-left p-5 rounded-2xl liquid-glass-subtle glass-hover-lift space-y-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <div className="flex items-center justify-between text-xs font-mono text-sky-700 dark:text-sky-400">
                <span>Page 02</span>
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-slate-950 dark:text-white">
                Finder Lounge Channels
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Discord-style interactive channels to send photos of found items and ask owner verification details.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigatePage('pipeline')}
              className="text-left p-5 rounded-2xl liquid-glass-subtle glass-hover-lift space-y-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <div className="flex items-center justify-between text-xs font-mono text-sky-700 dark:text-sky-400">
                <span>Page 03</span>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-slate-950 dark:text-white">
                Detective Pipeline &amp; Matches
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Inspect live 4-agent Gemini 2.5 Flash reasoning logs and 3-vector match breakdowns.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigatePage('dashboard')}
              className="text-left p-5 rounded-2xl liquid-glass-subtle glass-hover-lift space-y-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <div className="flex items-center justify-between text-xs font-mono text-sky-700 dark:text-sky-400">
                <span>Page 04</span>
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-slate-950 dark:text-white">
                My Dashboard
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Manage your personal reports, active matches, and real-time recovery notifications.
              </p>
            </button>
          </div>
        </div>
      </motion.section>
    </div>
  );
};
