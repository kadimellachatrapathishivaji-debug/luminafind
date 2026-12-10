import React, { Suspense, lazy, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { evaluateUserContextDecision } from './agents/detectivePipeline';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { IntroLandingPage, WorkspacePageId } from './components/IntroLandingPage';
import { useLuminaState } from './hooks/useLuminaState';
import { ItemMatch, ItemReport, ItemType, ReportFormInput } from './types';

// Lazy-loaded dedicated page views & modals for optimal bundle splitting
const ItemFeed = lazy(() =>
  import('./components/ItemFeed').then((m) => ({ default: m.ItemFeed }))
);
const CommunityChannelSection = lazy(() =>
  import('./components/CommunityChannelSection').then((m) => ({
    default: m.CommunityChannelSection,
  }))
);
const DetectiveWorkspace = lazy(() =>
  import('./components/DetectiveWorkspace').then((m) => ({
    default: m.DetectiveWorkspace,
  }))
);
const UserDashboard = lazy(() =>
  import('./components/UserDashboard').then((m) => ({
    default: m.UserDashboard,
  }))
);
const ReportModal = lazy(() =>
  import('./components/ReportModal').then((m) => ({ default: m.ReportModal }))
);
const VerificationModal = lazy(() =>
  import('./components/VerificationModal').then((m) => ({
    default: m.VerificationModal,
  }))
);

function LuminaFindWorkspace() {
  const {
    theme,
    toggleTheme,
    user,
    effectiveUser,
    isLiveAuthenticated,
    authError,
    items,
    matches,
    notifications,
    channelMessages,
    agentLogs,
    isPipelineRunning,
    handleGoogleSignIn,
    handleSignOut,
    submitNewReport,
    startClaimForFoundItem,
    submitChannelMessage,
    reactToChannelMessage,
    verifyMatchOwnership,
    markItemRecovered,
    markAllNotificationsRead,
  } = useLuminaState();

  const [activePage, setActivePage] = useState<WorkspacePageId>('intro');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(
    matches[0]?.id || null
  );

  // Report Modal state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportDefaultType, setReportDefaultType] = useState<ItemType>('found');

  // Verification Modal state
  const [verifyingMatchId, setVerifyingMatchId] = useState<string | null>(null);

  const activeVerifyingMatch = useMemo(
    () => matches.find((m) => m.id === verifyingMatchId) || null,
    [matches, verifyingMatchId]
  );

  const activeVerifyingLostItem = useMemo(
    () =>
      items.find((i) => i.id === activeVerifyingMatch?.lostItemId) || null,
    [items, activeVerifyingMatch]
  );

  const activeVerifyingFoundItem = useMemo(
    () =>
      items.find((i) => i.id === activeVerifyingMatch?.foundItemId) || null,
    [items, activeVerifyingMatch]
  );

  const unreadNotifCount = useMemo(
    () =>
      notifications.filter(
        (n) => !n.read && n.recipientId === effectiveUser.uid
      ).length,
    [notifications, effectiveUser.uid]
  );

  const contextDecision = useMemo(
    () =>
      evaluateUserContextDecision({
        userUid: effectiveUser.uid,
        isLiveAuthenticated,
        items,
        matches,
        unreadNotifCount,
      }),
    [effectiveUser.uid, isLiveAuthenticated, items, matches, unreadNotifCount]
  );

  const handleNavigatePage = (pageId: WorkspacePageId) => {
    setActivePage(pageId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReportModal = (defaultType: ItemType = 'found') => {
    setReportDefaultType(defaultType);
    setIsReportModalOpen(true);
  };

  const handleInspectMatch = (match: ItemMatch) => {
    setSelectedMatchId(match.id);
    setActivePage('pipeline');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartVerification = (match: ItemMatch) => {
    setSelectedMatchId(match.id);
    setVerifyingMatchId(match.id);
  };

  const handleClaimFoundItem = (foundItem: ItemReport) => {
    const claimMatch = startClaimForFoundItem(foundItem);
    setSelectedMatchId(claimMatch.id);
    setVerifyingMatchId(claimMatch.id);
  };

  const handleReportSubmit = async (input: ReportFormInput) => {
    const res = await submitNewReport(input);
    if (res.matches.length > 0) {
      setSelectedMatchId(res.matches[0].id);
    }
    setActivePage('feed');
  };

  return (
    <div className="min-h-screen liquid-ambient-bg text-slate-900 dark:text-slate-100 transition-colors duration-200 flex flex-col justify-between relative">
      {/* Moving Aurora Lava Lamp Layer Behind Liquid Glass UI */}
      <div className="aurora-backdrop-container" aria-hidden="true">
        <div className="aurora-ribbon-1" />
        <div className="aurora-ribbon-2" />
        <div className="aurora-ribbon-3" />
        <div className="aurora-lava-4" />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen justify-between">
        <Navbar
          activeSection={activePage}
          onNavigate={handleNavigatePage}
          onOpenReportModal={() => handleOpenReportModal('found')}
        />

        <WorkspaceToolbar
          activePage={activePage}
          onNavigatePage={handleNavigatePage}
          onOpenReportModal={handleOpenReportModal}
          contextDecision={contextDecision}
          theme={theme}
          onToggleTheme={toggleTheme}
          user={user}
          effectiveUser={effectiveUser}
          isLiveAuthenticated={isLiveAuthenticated}
          authError={authError}
          onSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          itemCount={items.length}
          channelCount={channelMessages.length}
          matchCount={matches.length}
          unreadNotifCount={unreadNotifCount}
        />

        <main className="flex-1 pb-16">
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
                <div className="liquid-glass rounded-3xl p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                  Loading dedicated detective workspace section...
                </div>
              </div>
            }
          >
            <AnimatePresence mode="wait">
              {activePage === 'intro' && (
                <motion.div
                  key="page-intro"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <IntroLandingPage
                    user={user}
                    effectiveUser={effectiveUser}
                    isLiveAuthenticated={isLiveAuthenticated}
                    onSignIn={handleGoogleSignIn}
                    onNavigatePage={handleNavigatePage}
                    onOpenReportModal={handleOpenReportModal}
                    items={items}
                    matches={matches}
                    latestLogs={agentLogs}
                  />
                </motion.div>
              )}

              {activePage === 'feed' && (
                <motion.div
                  key="page-feed"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <ItemFeed
                    items={items}
                    matches={matches}
                    onInspectMatch={handleInspectMatch}
                    onStartVerification={handleStartVerification}
                    onClaimFoundItem={handleClaimFoundItem}
                    onMarkRecovered={markItemRecovered}
                    onOpenReportModal={handleOpenReportModal}
                  />
                </motion.div>
              )}

              {activePage === 'community' && (
                <motion.div
                  key="page-community"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <CommunityChannelSection
                    effectiveUser={effectiveUser}
                    items={items}
                    messages={channelMessages}
                    onSendMessage={submitChannelMessage}
                    onReactMessage={reactToChannelMessage}
                    onClaimFoundItem={handleClaimFoundItem}
                  />
                </motion.div>
              )}

              {activePage === 'pipeline' && (
                <motion.div
                  key="page-pipeline"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <DetectiveWorkspace
                    items={items}
                    matches={matches}
                    selectedMatchId={selectedMatchId}
                    onSelectMatch={setSelectedMatchId}
                    onStartVerification={handleStartVerification}
                    onMarkRecovered={markItemRecovered}
                    agentLogs={agentLogs}
                    isPipelineRunning={isPipelineRunning}
                  />
                </motion.div>
              )}

              {activePage === 'dashboard' && (
                <motion.div
                  key="page-dashboard"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <UserDashboard
                    effectiveUser={effectiveUser}
                    items={items}
                    matches={matches}
                    notifications={notifications}
                    onInspectMatch={handleInspectMatch}
                    onStartVerification={handleStartVerification}
                    onMarkRecovered={markItemRecovered}
                    onMarkAllNotificationsRead={markAllNotificationsRead}
                    onOpenReportModal={() => handleOpenReportModal('found')}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </Suspense>
        </main>

        <footer className="border-t border-slate-200/70 dark:border-slate-800/80 py-8 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <p>
              LuminaFind — Autonomous Lost &amp; Found Detective Platform · Annamacharya College, Boyanapalli
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => handleNavigatePage('intro')}
                className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                Intro Story
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleNavigatePage('feed')}
                className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                Live Feed
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleNavigatePage('community')}
                className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                Finder Lounge
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleNavigatePage('pipeline')}
                className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                4-Agent Pipeline
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleNavigatePage('dashboard')}
                className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                My Dashboard
              </button>
            </div>
          </div>
        </footer>
      </div>

      <Suspense fallback={null}>
        <ReportModal
          isOpen={isReportModalOpen}
          defaultType={reportDefaultType}
          onClose={() => setIsReportModalOpen(false)}
          onSubmitReport={handleReportSubmit}
        />

        <VerificationModal
          isOpen={Boolean(activeVerifyingMatch)}
          match={activeVerifyingMatch}
          lostItem={activeVerifyingLostItem}
          foundItem={activeVerifyingFoundItem}
          onClose={() => setVerifyingMatchId(null)}
          onSubmitVerification={async (params) => {
            await verifyMatchOwnership(params);
          }}
          onMarkRecovered={async (matchId) => {
            await markItemRecovered(matchId);
          }}
        />
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LuminaFindWorkspace />
    </ErrorBoundary>
  );
}
