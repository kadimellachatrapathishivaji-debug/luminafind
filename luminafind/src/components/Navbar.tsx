import React from 'react';
import { WorkspacePageId } from './IntroLandingPage';

interface NavbarProps {
  activeSection: WorkspacePageId;
  onNavigate: (sectionId: WorkspacePageId) => void;
  onOpenReportModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  onOpenReportModal,
}) => {
  const navLinks: Array<{ id: WorkspacePageId; label: string }> = [
    { id: 'intro', label: 'Intro Story' },
    { id: 'feed', label: 'Live Feed' },
    { id: 'community', label: 'Finder Lounge' },
    { id: 'pipeline', label: 'Detective Pipeline' },
    { id: 'dashboard', label: 'My Dashboard' },
  ];

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: WorkspacePageId
  ) => {
    e.preventDefault();
    onNavigate(sectionId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 w-full px-4 sm:px-8 pt-3 pb-2">
      <div className="max-w-7xl mx-auto liquid-glass rounded-2xl px-6 py-3.5 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#intro"
          onClick={(e) => handleLinkClick(e, 'intro')}
          className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 rounded"
        >
          LuminaFind
        </a>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          {navLinks.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => handleLinkClick(e, link.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-500 ${
                  isActive
                    ? 'border-sky-600 dark:border-sky-400 text-slate-950 dark:text-white font-semibold'
                    : 'border-transparent hover:text-slate-950 dark:hover:text-white hover:border-slate-400/60'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenReportModal}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            Report Item
          </button>
        </div>
      </div>
    </header>
  );
};
