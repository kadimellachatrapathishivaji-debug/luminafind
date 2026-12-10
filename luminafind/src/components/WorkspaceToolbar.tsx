import React from 'react';
import { ArrowRight, Compass, LogIn, LogOut, Moon, Sparkles, Sun, UserCheck } from 'lucide-react';
import { ContextDecisionRecommendation } from '../agents/detectivePipeline';
import { UserProfile } from '../types';
import { WorkspacePageId } from './IntroLandingPage';

interface WorkspaceToolbarProps {
  activePage: WorkspacePageId;
  onNavigatePage: (pageId: WorkspacePageId) => void;
  onOpenReportModal: (defaultType: 'lost' | 'found') => void;
  contextDecision: ContextDecisionRecommendation;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: UserProfile | null;
  effectiveUser: UserProfile;
  isLiveAuthenticated: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  itemCount: number;
  channelCount: number;
  matchCount: number;
  unreadNotifCount: number;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  activePage,
  onNavigatePage,
  onOpenReportModal,
  contextDecision,
  theme,
  onToggleTheme,
  user,
  effectiveUser,
  isLiveAuthenticated,
  authError,
  onSignIn,
  onSignOut,
  itemCount,
  channelCount,
  matchCount,
  unreadNotifCount,
}) => {
  const menuTabs: Array<{ id: WorkspacePageId; label: string; count?: number }> = [
    { id: 'intro', label: 'Intro Story' },
    { id: 'feed', label: 'Live Feed', count: itemCount },
    { id: 'community', label: 'Finder Lounge', count: channelCount },
    { id: 'pipeline', label: 'Detective Pipeline', count: matchCount },
    { id: 'dashboard', label: 'My Dashboard', count: unreadNotifCount },
  ];

  const handleAssistantAction = () => {
    if (contextDecision.openReportModalType) {
      onOpenReportModal(contextDecision.openReportModalType);
      return;
    }
    onNavigatePage(contextDecision.targetPage);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-3 pb-2 space-y-2.5">
      {/* Top Status & Section Switcher Toolbar */}
      <div className="liquid-glass-subtle rounded-2xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
        {/* Section Switcher Menu Pills (accessible on all viewports) */}
        <div
          role="tablist"
          aria-label="Workspace Section Menu"
          className="flex items-center gap-1.5 overflow-x-auto py-0.5"
        >
          {menuTabs.map((tab) => {
            const isActive = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onNavigatePage(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span className="ml-1.5 font-mono opacity-80">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Controls: Firestore Status, Light/Dark Liquid Glass Toggle, Google Auth */}
        <div className="flex flex-wrap items-center gap-3 ml-auto">
          <span className="hidden xl:inline text-xs text-slate-600 dark:text-slate-400">
            {isLiveAuthenticated
              ? `Cloud Firestore Connected (${user?.email || user?.displayName})`
              : 'Sign in with Google to sync reports to Cloud Firestore'}
          </span>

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

          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl liquid-glass text-xs font-medium text-slate-900 dark:text-slate-100">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <UserCheck
                    className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate max-w-[130px]">{user.displayName}</span>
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

      {/* Smart Context-Aware Detective Assistant Decision Bar */}
      <div
        role="region"
        aria-label="Context-Aware Detective Assistant Recommendation"
        className="liquid-glass-subtle rounded-2xl px-4 sm:px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
      >
        <div className="flex items-start sm:items-center gap-2.5">
          <Sparkles
            className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <div>
            <span className="font-bold text-slate-900 dark:text-white">
              Detective Assistant Decision:{' '}
            </span>
            <span className="font-semibold text-sky-800 dark:text-sky-300">
              {contextDecision.decisionHeadline}
            </span>
            <span className="hidden md:inline text-slate-600 dark:text-slate-300">
              {' '}
              — {contextDecision.contextualReasoning}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 dark:text-slate-400">
            <Compass className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span className="truncate max-w-[240px]">{contextDecision.campusCheckpoint}</span>
          </span>
          <button
            type="button"
            onClick={handleAssistantAction}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600/15 hover:bg-sky-600/25 text-sky-900 dark:text-sky-200 font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{contextDecision.recommendedActionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {authError && (
        <div
          role="status"
          aria-live="polite"
          className="liquid-glass rounded-xl px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-4"
        >
          <span>
            Google Sign-In note: {authError} Continuing seamlessly with active profile ({effectiveUser.displayName}).
          </span>
        </div>
      )}
    </div>
  );
};
