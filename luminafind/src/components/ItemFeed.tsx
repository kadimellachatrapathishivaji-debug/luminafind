import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  MapPin,
  PackageSearch,
  Search,
  ShieldQuestion,
} from 'lucide-react';
import { ItemMatch, ItemReport, ItemStatus } from '../types';

interface ItemFeedProps {
  items: ItemReport[];
  matches: ItemMatch[];
  onInspectMatch: (match: ItemMatch) => void;
  onStartVerification: (match: ItemMatch) => void;
  onClaimFoundItem: (foundItem: ItemReport) => void;
  onMarkRecovered: (itemOrMatchId: string) => void;
  onOpenReportModal: (defaultType?: 'lost' | 'found') => void;
}

const CATEGORIES = [
  'All Categories',
  'Timepieces',
  'Bags & Luggage',
  'Audio Hardware',
  'Documents & Keys',
];

export const ItemFeed: React.FC<ItemFeedProps> = ({
  items,
  matches,
  onInspectMatch,
  onStartVerification,
  onClaimFoundItem,
  onMarkRecovered,
  onOpenReportModal,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All Categories');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Map item ID to its top match for quick lookup
  const matchByItemId = useMemo(() => {
    const map = new Map<string, ItemMatch>();
    matches.forEach((m) => {
      const existingLost = map.get(m.lostItemId);
      if (!existingLost || m.overallScore > existingLost.overallScore) {
        map.set(m.lostItemId, m);
      }
      const existingFound = map.get(m.foundItemId);
      if (!existingFound || m.overallScore > existingFound.overallScore) {
        map.set(m.foundItemId, m);
      }
    });
    return map;
  }, [matches]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }
      if (
        categoryFilter !== 'All Categories' &&
        item.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const hay = `${item.title} ${item.description} ${item.locationName} ${item.category} ${item.brandModel || ''}`.toLowerCase();
        if (!hay.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [items, typeFilter, categoryFilter, searchQuery]);

  const handleImgError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <section
      id="feed"
      aria-labelledby="feed-heading"
      className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h2
            id="feed-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50"
          >
            Lost &amp; Found Belongings Gallery
          </h2>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300">
            Browse photos of found items uploaded by the community or claim your belonging by answering the finder’s verification details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start">
          <button
            type="button"
            onClick={() => onOpenReportModal('found')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload Found Item Photo</span>
          </button>

          {/* Interactive Type Segmented Filter Control */}
          <div
            role="group"
            aria-label="Filter items by report status"
            className="inline-flex items-center gap-1 p-1 rounded-xl liquid-glass"
          >
            {(['all', 'lost', 'found'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                  typeFilter === t
                    ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {t === 'all' ? 'All Reports' : t === 'lost' ? 'Lost Items' : 'Found Items'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Category Filter Bar & Search Input */}
      <div className="liquid-glass rounded-2xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter items by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setCategoryFilter(category)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                categoryFilter === category
                  ? 'bg-slate-900/90 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] sm:min-w-[300px]">
          <label htmlFor="feed-search-input" className="sr-only">
            Search lost and found reports
          </label>
          <Search
            className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="feed-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brand, color, location, or mark..."
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl bg-white/75 dark:bg-slate-900/80 border border-slate-300/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Populated Grid or Empty State */}
      {filteredItems.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-12 text-center space-y-4">
          <PackageSearch
            className="w-10 h-10 text-slate-500 dark:text-slate-400 mx-auto"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {items.length === 0
                ? 'No Lost or Found Items Reported Yet'
                : 'No Matching Reports Found'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              {items.length === 0
                ? 'This workspace starts completely fresh with real data only. Upload a photo of an item you found or report a lost belonging to begin.'
                : 'No items matched your current filter criteria. Try clearing the search filter or report a new lost or found item.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setCategoryFilter('All Categories');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-semibold rounded-xl liquid-glass text-slate-900 dark:text-slate-100 hover:opacity-90 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenReportModal('found')}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer"
            >
              Upload Found Item Photo
            </button>
            <button
              type="button"
              onClick={() => onOpenReportModal('lost')}
              className="px-4 py-2 text-xs font-semibold rounded-xl liquid-glass text-slate-900 dark:text-slate-100 hover:opacity-90 cursor-pointer"
            >
              Report Lost Item
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const linkedMatch = matchByItemId.get(item.id);
            const showFallback = !item.imageUrl || failedImages[item.id];
            const eventDate = new Date(item.eventTimestamp).toLocaleDateString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <article
                key={item.id}
                className="liquid-glass rounded-2xl overflow-hidden flex flex-col justify-between glass-hover-lift"
              >
                <div>
                  {/* Resilient 4:3 Media Header with Measured Scrim */}
                  <div className="relative aspect-4/3 w-full bg-slate-200/70 dark:bg-slate-800/70 overflow-hidden">
                    {!showFallback ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        onError={() => handleImgError(item.id)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-200 via-sky-100 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-sky-950">
                        <PackageSearch
                          className="w-9 h-9 text-sky-700 dark:text-sky-400 mb-2"
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {item.category} · {item.primaryColor || 'Verified Report'}
                        </span>
                      </div>
                    )}

                    {/* Measured contrast scrim for top-right confidence indicator */}
                    {linkedMatch && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 flex items-center justify-between text-white">
                        <div className="text-xs">
                          <span className="font-semibold">
                            AI Detective Match Available
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono">
                            {linkedMatch.distanceKm} km away
                          </span>
                        </div>
                        <div
                          className="flex items-center gap-1.5 font-mono text-xs font-bold text-sky-300"
                          title={`Match confidence: ${linkedMatch.overallScore}%`}
                        >
                          <svg className="w-5 h-5 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                            <circle
                              cx="18"
                              cy="18"
                              r="14"
                              fill="none"
                              stroke="rgba(255,255,255,0.25)"
                              strokeWidth="3.5"
                            />
                            <circle
                              cx="18"
                              cy="18"
                              r="14"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3.5"
                              strokeDasharray={`${(linkedMatch.overallScore / 100) * 88} 88`}
                              strokeLinecap="round"
                            />
                          </svg>
                          <span>{linkedMatch.overallScore}%</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Body with Zero-Pill Unboxed Typographic Metadata */}
                  <div className="p-6 space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.type === 'lost' ? 'Lost Report' : 'Found Report'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>By {item.reporterName}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.status === ItemStatus.RECOVERED ||
                          item.status === ItemStatus.VERIFIED
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : item.status === ItemStatus.MATCHED
                            ? 'text-sky-700 dark:text-sky-400 font-semibold'
                            : 'text-slate-700 dark:text-slate-300'
                        }
                      >
                        {item.status}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-950 dark:text-slate-50 leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {item.description}
                    </p>

                    {/* Unboxed Extracted Gemini Metadata */}
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <div>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          Visual Profile:
                        </span>{' '}
                        <span>{item.primaryColor || 'Standard'}</span>
                        {item.secondaryColor ? (
                          <>
                            <span aria-hidden="true"> / </span>
                            <span>{item.secondaryColor}</span>
                          </>
                        ) : null}
                        {item.brandModel ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{item.brandModel}</span>
                          </>
                        ) : null}
                      </div>

                      {item.type === 'found' && (
                        <div>
                          <span className="font-medium text-sky-800 dark:text-sky-300">
                            Verification Gate:
                          </span>{' '}
                          <span>
                            Finder requires answers to {item.verificationTraits?.length || 3} hidden item details to claim
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.locationName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono shrink-0">{eventDate}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="px-6 pb-6 pt-2 flex flex-wrap items-center gap-2.5">
                  {linkedMatch ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onInspectMatch(linkedMatch)}
                        aria-label={`Inspect match breakdown for ${item.title}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl liquid-glass-subtle text-slate-900 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Inspect Match ({linkedMatch.overallScore}%)</span>
                      </button>

                      {item.status !== ItemStatus.RECOVERED && (
                        <button
                          type="button"
                          onClick={() => onStartVerification(linkedMatch)}
                          aria-label={`Claim and verify ownership for ${item.title}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                        >
                          <ShieldQuestion className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {linkedMatch.status === 'Verified'
                              ? 'View Handoff Plan'
                              : 'Verify Ownership'}
                          </span>
                        </button>
                      )}
                    </>
                  ) : item.type === 'found' ? (
                    <div className="w-full flex items-center justify-between gap-2">
                      {item.status !== ItemStatus.RECOVERED ? (
                        <button
                          type="button"
                          onClick={() => onClaimFoundItem(item)}
                          aria-label={`Answer details to verify ownership of ${item.title}`}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                        >
                          <ShieldQuestion className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Claim &amp; Answer Details to Verify</span>
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Verified &amp; Returned to Owner
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="w-full flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span>Stage 2 Matcher monitoring found photos</span>
                      {item.status !== ItemStatus.RECOVERED && (
                        <button
                          type="button"
                          onClick={() => onMarkRecovered(item.id)}
                          aria-label={`Mark ${item.title} as recovered`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg liquid-glass-subtle text-slate-900 dark:text-slate-100 font-medium hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>Mark Recovered</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
