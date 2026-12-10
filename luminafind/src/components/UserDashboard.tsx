import React, { useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, Eye, ShieldQuestion } from 'lucide-react';
import {
  ItemMatch,
  ItemReport,
  ItemStatus,
  UserNotification,
  UserProfile,
} from '../types';

interface UserDashboardProps {
  effectiveUser: UserProfile;
  items: ItemReport[];
  matches: ItemMatch[];
  notifications: UserNotification[];
  onInspectMatch: (match: ItemMatch) => void;
  onStartVerification: (match: ItemMatch) => void;
  onMarkRecovered: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onOpenReportModal: () => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  effectiveUser,
  items,
  matches,
  notifications,
  onInspectMatch,
  onStartVerification,
  onMarkRecovered,
  onMarkAllNotificationsRead,
  onOpenReportModal,
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'matches' | 'notifications'>(
    'reports'
  );

  const myReports = items.filter((item) => item.ownerId === effectiveUser.uid);

  const myMatches = matches.filter(
    (m) =>
      m.ownerId === effectiveUser.uid ||
      myReports.some((r) => r.id === m.lostItemId || r.id === m.foundItemId)
  );

  const myNotifications = notifications.filter(
    (n) => n.recipientId === effectiveUser.uid
  );

  const unreadCount = myNotifications.filter((n) => !n.read).length;

  return (
    <section
      id="dashboard"
      aria-labelledby="dashboard-heading"
      className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h2
            id="dashboard-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50"
          >
            Investigator Command Dashboard
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Active profile: {effectiveUser.displayName} · Manage your real reports, ownership verifications, and recovery alerts.
          </p>
        </div>

        {/* Interactive Dashboard Tab Controls */}
        <div
          role="tablist"
          aria-label="Dashboard sections"
          className="inline-flex items-center gap-1 p-1 rounded-xl liquid-glass self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
              activeTab === 'reports'
                ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            My Reports ({myReports.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'matches'}
            onClick={() => setActiveTab('matches')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
              activeTab === 'matches'
                ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Active Matches ({myMatches.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notifications'}
            onClick={() => setActiveTab('notifications')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
              activeTab === 'notifications'
                ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Notifications ({unreadCount} unread)
          </button>
        </div>
      </div>

      {/* Tab Panel 1: My Reports */}
      {activeTab === 'reports' && (
        <div className="liquid-glass rounded-3xl overflow-hidden">
          {myReports.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-300">
                You have not logged any lost or found reports yet.
              </p>
              <button
                type="button"
                onClick={onOpenReportModal}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl cursor-pointer"
              >
                Log First Report
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {myReports.map((item) => (
                <div
                  key={item.id}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/30 dark:hover:bg-slate-900/30 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.type.toUpperCase()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Status: {item.status}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.locationName}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300 max-w-2xl">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {item.status !== ItemStatus.RECOVERED ? (
                      <button
                        type="button"
                        onClick={() => onMarkRecovered(item.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl liquid-glass-subtle text-slate-900 dark:text-slate-100 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        <span>Mark as Recovered</span>
                      </button>
                    ) : (
                      <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        Case Recovered
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab Panel 2: Active Matches */}
      {activeTab === 'matches' && (
        <div className="liquid-glass rounded-3xl overflow-hidden">
          {myMatches.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600 dark:text-slate-400">
              No active matches yet. Stage 2 Spatio-Temporal Matcher will flag correlations automatically when matching reports are submitted.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {myMatches.map((m) => {
                const lItem = items.find((i) => i.id === m.lostItemId);
                const fItem = items.find((i) => i.id === m.foundItemId);
                return (
                  <div
                    key={m.id}
                    className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono">
                        <span className="font-bold text-sky-700 dark:text-sky-400">
                          {m.overallScore}% Confidence
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Semantic: {m.semanticScore}%</span>
                        <span aria-hidden="true">·</span>
                        <span>Distance: {m.distanceKm} km</span>
                        <span aria-hidden="true">·</span>
                        <span>Status: {m.status}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-white">
                        {lItem?.title || 'Lost Item'} ↔ {fItem?.title || 'Found Item'}
                      </h3>
                      <p className="text-xs text-slate-700 dark:text-slate-300 max-w-3xl">
                        {m.reasoning}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onInspectMatch(m)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl liquid-glass-subtle text-slate-900 dark:text-slate-100 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Inspect Breakdown</span>
                      </button>
                      {m.status !== 'Recovered' && (
                        <button
                          type="button"
                          onClick={() => onStartVerification(m)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ShieldQuestion className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {m.status === 'Verified'
                              ? 'View Handoff Checklist'
                              : 'Blind Verification'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab Panel 3: Real-Time Notifications */}
      {activeTab === 'notifications' && (
        <div
          className="liquid-glass rounded-3xl overflow-hidden"
          aria-live="polite"
        >
          <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bell className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>Stage 4 Recovery &amp; Notification Log</span>
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllNotificationsRead}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mark all as read</span>
              </button>
            )}
          </div>

          {myNotifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600 dark:text-slate-400">
              No notifications yet. You will receive real-time alerts here when a match is discovered or an ownership claim is verified.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {myNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-5 sm:p-6 space-y-1 ${
                    !notif.read ? 'bg-sky-500/5 dark:bg-sky-400/5' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-950 dark:text-white">
                      {notif.title}
                    </span>
                    <span className="font-mono shrink-0">
                      {new Date(notif.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {notif.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
