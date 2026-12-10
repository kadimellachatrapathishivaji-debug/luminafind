import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  Hash,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquareReply,
  PackageSearch,
  Search,
  Send,
  ShieldQuestion,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  ChannelCategoryId,
  CommunityChannelMessage,
  ItemReport,
  UserProfile,
} from '../types';
import { PRESET_LOCATIONS } from '../utils/geo';
import { compressImageToBase64 } from '../utils/validation';

interface CommunityChannelSectionProps {
  effectiveUser: UserProfile;
  items: ItemReport[];
  messages: CommunityChannelMessage[];
  onSendMessage: (params: {
    channelId: ChannelCategoryId;
    postType: 'found_photo_drop' | 'lost_inquiry' | 'verification_reply';
    message: string;
    locationName: string;
    imageUrl?: string;
    imageBase64?: string;
    imageMimeType?: string;
    verificationQuestionPrompt?: string;
    alsoPublishToFeed?: boolean;
    itemTitle?: string;
    category?: string;
  }) => Promise<CommunityChannelMessage>;
  onReactMessage: (messageId: string, reactionType: 'sighted' | 'helpful') => void;
  onClaimFoundItem: (foundItem: ItemReport) => void;
}

const CHANNELS: {
  id: ChannelCategoryId;
  name: string;
  description: string;
  defaultCategory: string;
}[] = [
  {
    id: 'general-sightings',
    name: 'general-lost-and-found',
    description: 'Live campus sightings, found item drops, and owner Q&A across Annamacharya College, Boyanapalli.',
    defaultCategory: 'Timepieces',
  },
  {
    id: 'found-photo-drops',
    name: 'found-item-photo-drops',
    description: 'Send pictures of lost items you found and ask verification details from claimants.',
    defaultCategory: 'Timepieces',
  },
  {
    id: 'timepieces-jewelry',
    name: 'timepieces-and-jewelry',
    description: 'Watches, rings, bracelets, and engraved heirlooms.',
    defaultCategory: 'Timepieces',
  },
  {
    id: 'tech-audio-gear',
    name: 'tech-and-audio-gear',
    description: 'Headphones, cameras, lenses, laptops, and serialized hardware.',
    defaultCategory: 'Audio Hardware',
  },
  {
    id: 'bags-keys-documents',
    name: 'bags-keys-and-id',
    description: 'Messenger bags, backpacks, passport wallets, and key rings.',
    defaultCategory: 'Bags & Luggage',
  },
];

export const CommunityChannelSection: React.FC<CommunityChannelSectionProps> = ({
  effectiveUser,
  items,
  messages,
  onSendMessage,
  onReactMessage,
  onClaimFoundItem,
}) => {
  const [activeChannelId, setActiveChannelId] =
    useState<ChannelCategoryId>('general-sightings');
  const [channelSearch, setChannelSearch] = useState('');
  const [postType, setPostType] = useState<
    'found_photo_drop' | 'lost_inquiry' | 'verification_reply'
  >('found_photo_drop');
  const [messageInput, setMessageInput] = useState('');
  const [itemTitleInput, setItemTitleInput] = useState('');
  const [locationName, setLocationName] = useState(PRESET_LOCATIONS[0].name);
  const [verificationQuestionInput, setVerificationQuestionInput] = useState('');
  const [attachedImageUrl, setAttachedImageUrl] = useState<string | undefined>(
    undefined
  );
  const [attachedBase64, setAttachedBase64] = useState<string | undefined>(
    undefined
  );
  const [attachedMime, setAttachedMime] = useState<string | undefined>(undefined);
  const [alsoPublishToFeed, setAlsoPublishToFeed] = useState(true);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [failedMsgImages, setFailedMsgImages] = useState<Record<string, boolean>>(
    {}
  );

  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeChannel = useMemo(
    () => CHANNELS.find((c) => c.id === activeChannelId) || CHANNELS[0],
    [activeChannelId]
  );

  const channelCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    CHANNELS.forEach((c) => {
      counts[c.id] = 0;
    });
    messages.forEach((m) => {
      counts[m.channelId] = (counts[m.channelId] || 0) + 1;
    });
    return counts;
  }, [messages]);

  const visibleMessages = useMemo(() => {
    return messages.filter((m) => {
      if (m.channelId !== activeChannelId) return false;
      if (channelSearch.trim() !== '') {
        const q = channelSearch.toLowerCase();
        const hay = `${m.senderName} ${m.message} ${m.locationName} ${
          m.verificationQuestionPrompt || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [messages, activeChannelId, channelSearch]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setComposerError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file);
      setAttachedImageUrl(compressed.dataUrl);
      setAttachedBase64(compressed.base64Data);
      setAttachedMime(compressed.mimeType);
    } catch (err) {
      setComposerError(
        err instanceof Error ? err.message : 'Could not process image upload.'
      );
    }
  };

  const handleReplyToMessage = (msg: CommunityChannelMessage) => {
    setPostType('verification_reply');
    setMessageInput(`@${msg.senderName} Regarding the item at ${msg.locationName}: `);
    composerTextareaRef.current?.focus();
  };

  const handleClaimFromChannelMessage = (msg: CommunityChannelMessage) => {
    const linked = msg.linkedItemId
      ? items.find((i) => i.id === msg.linkedItemId)
      : undefined;

    if (linked) {
      onClaimFoundItem(linked);
      return;
    }

    // Synthesize an ItemReport from the channel photo drop if not already in items
    const syntheticItem: ItemReport = {
      id: msg.linkedItemId || `item_channel_${msg.id}`,
      ownerId: msg.senderId,
      reporterName: msg.senderName,
      type: 'found',
      status: 'Reported' as ItemReport['status'],
      title: msg.message.slice(0, 64) || 'Found Belonging from Finder Lounge',
      description: msg.message,
      category: activeChannel.defaultCategory,
      primaryColor: 'Verified Photo Drop',
      locationName: msg.locationName,
      latitude: PRESET_LOCATIONS[0].latitude,
      longitude: PRESET_LOCATIONS[0].longitude,
      eventTimestamp: msg.createdAt,
      imageUrl: msg.imageUrl,
      verificationTraits: msg.verificationQuestionPrompt
        ? [msg.verificationQuestionPrompt]
        : ['Specific engraving, tag, or hidden mark known only to owner'],
      finderQuestions: msg.verificationQuestionPrompt
        ? [
            msg.verificationQuestionPrompt,
            'Can you describe any secondary color, strap, or interior detail?',
            'What exact landmark or time did you last have this item?',
          ]
        : undefined,
      createdAt: msg.createdAt,
      updatedAt: msg.createdAt,
    };

    onClaimFoundItem(syntheticItem);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposerError(null);

    if (messageInput.trim().length < 3) {
      setComposerError(
        'Please enter a message or description of the item (at least 3 characters).'
      );
      return;
    }

    setIsSending(true);
    try {
      await onSendMessage({
        channelId: activeChannelId,
        postType,
        message: messageInput.trim(),
        locationName,
        imageUrl: attachedImageUrl,
        imageBase64: attachedBase64,
        imageMimeType: attachedMime,
        verificationQuestionPrompt:
          postType === 'found_photo_drop'
            ? verificationQuestionInput.trim()
            : undefined,
        alsoPublishToFeed: postType === 'found_photo_drop' && alsoPublishToFeed,
        itemTitle: itemTitleInput.trim() || undefined,
        category: activeChannel.defaultCategory,
      });

      setMessageInput('');
      setItemTitleInput('');
      setVerificationQuestionInput('');
      setAttachedImageUrl(undefined);
      setAttachedBase64(undefined);
      setAttachedMime(undefined);
    } catch (err) {
      setComposerError(
        err instanceof Error ? err.message : 'Failed to post message to channel.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section
      id="community"
      aria-labelledby="community-heading"
      className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-mono text-sky-700 dark:text-sky-400">
            Interactive Community Channels · Real-Time Photo Drops &amp; Ownership Q&amp;A
          </p>
          <h2
            id="community-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50"
          >
            Community Finder Lounge
          </h2>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 max-w-3xl">
            Interact directly with finders and owners across dedicated channels. Send pictures of lost items you found, ask detail questions to verify the true owner, or reply to active sightings.
          </p>
        </div>
      </div>

      {/* Main Discord-Inspired Liquid Glass Workspace */}
      <div className="liquid-glass rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        {/* Left Sidebar: Channel List */}
        <aside
          aria-label="Finder Lounge Channels"
          className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200/70 dark:border-slate-800/80 p-5 flex flex-col justify-between gap-6 bg-white/30 dark:bg-slate-950/30"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Active Finder Channels
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                {messages.length} Posts
              </span>
            </div>

            <div className="space-y-1.5" role="tablist" aria-label="Channel categories">
              {CHANNELS.map((channel) => {
                const isSelected = channel.id === activeChannelId;
                return (
                  <button
                    key={channel.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveChannelId(channel.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Hash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{channel.name}</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[11px] shrink-0 ${
                        isSelected
                          ? 'text-sky-200 dark:text-slate-900'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {channelCounts[channel.id] || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Investigator / Finder Card */}
          <div className="p-3.5 rounded-2xl liquid-glass-subtle space-y-1.5 text-xs">
            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              Posting as {effectiveUser.displayName}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Found an item? Upload a photo from your device below and set a verification question so only the real owner can claim it.
            </p>
          </div>
        </aside>

        {/* Right Main Column: Channel Header + Message Stream + Discord-style Composer */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col justify-between">
          {/* Channel Top Bar */}
          <div className="p-4 sm:px-6 border-b border-slate-200/70 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-950 dark:text-white">
                <Hash className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>{activeChannel.name}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {activeChannel.description}
              </p>
            </div>

            <div className="relative min-w-[210px] sm:min-w-[240px]">
              <label htmlFor="channel-search-input" className="sr-only">
                Search messages in #{activeChannel.name}
              </label>
              <Search
                className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="channel-search-input"
                type="search"
                value={channelSearch}
                onChange={(e) => setChannelSearch(e.target.value)}
                placeholder={`Search #${activeChannel.name}...`}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white/75 dark:bg-slate-900/80 border border-slate-300/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Interactive Message Stream */}
          <div
            className="p-4 sm:p-6 space-y-4 max-h-[540px] overflow-y-auto flex-1"
            aria-live="polite"
          >
            {visibleMessages.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <PackageSearch
                  className="w-9 h-9 text-slate-500 dark:text-slate-400 mx-auto"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    No messages in #{activeChannel.name} yet
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Be the first to upload a photo of a found item or ask about a lost belonging below.
                  </p>
                </div>
              </div>
            ) : (
              visibleMessages.map((msg) => {
                const timeFormatted = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const hasPhoto = Boolean(msg.imageUrl && !failedMsgImages[msg.id]);

                return (
                  <article
                    key={msg.id}
                    className="p-4 sm:p-5 rounded-2xl liquid-glass-subtle space-y-3"
                  >
                    {/* Message Author & Unboxed Metadata Line (Zero-Pill Discipline) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        <span className="font-bold text-slate-950 dark:text-white">
                          {msg.senderName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            msg.postType === 'found_photo_drop'
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : msg.postType === 'lost_inquiry'
                              ? 'font-semibold text-amber-700 dark:text-amber-400'
                              : 'font-medium text-sky-700 dark:text-sky-400'
                          }
                        >
                          {msg.postType === 'found_photo_drop'
                            ? 'Found Item Photo Drop'
                            : msg.postType === 'lost_inquiry'
                            ? 'Searching for Lost Item'
                            : 'Finder / Owner Reply'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" aria-hidden="true" />
                          <span>{msg.locationName}</span>
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {timeFormatted}
                      </span>
                    </div>

                    {/* Message Body */}
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {msg.message}
                    </p>

                    {/* Attached Found/Lost Item Photograph */}
                    {msg.imageUrl && (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-1">
                        <div className="sm:col-span-5 aspect-4/3 rounded-xl overflow-hidden bg-slate-200/70 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
                          {hasPhoto ? (
                            <img
                              src={msg.imageUrl}
                              alt={`Photo shared by ${msg.senderName}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedMsgImages((prev) => ({
                                  ...prev,
                                  [msg.id]: true,
                                }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-slate-600 dark:text-slate-400">
                              <Camera className="w-6 h-6 mb-1" aria-hidden="true" />
                              <span>Evidence Photo Attached</span>
                            </div>
                          )}
                        </div>

                        {msg.postType === 'found_photo_drop' && (
                          <div className="sm:col-span-7 p-4 rounded-xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-2.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                              <ShieldQuestion
                                className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Finder’s Ownership Verification Prompt</span>
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                              “
                              {msg.verificationQuestionPrompt ||
                                'Describe the private markings, serial engraving, or interior contents to verify this belongs to you.'}
                              ”
                            </p>
                            <button
                              type="button"
                              onClick={() => handleClaimFromChannelMessage(msg)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <ShieldQuestion className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Claim &amp; Answer Details to Verify</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Interactive Discord-Style Action Bar */}
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onReactMessage(msg.id, 'sighted')}
                          aria-label={`Mark sighted on post by ${msg.senderName}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border border-slate-200/70 dark:border-slate-700/70 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                          <span>Sighted</span>
                          <span className="font-mono tabular-nums font-semibold">
                            {msg.sightedCount}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onReactMessage(msg.id, 'helpful')}
                          aria-label={`Mark helpful on post by ${msg.senderName}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border border-slate-200/70 dark:border-slate-700/70 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ThumbsUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>Helpful</span>
                          <span className="font-mono tabular-nums font-semibold">
                            {msg.helpfulCount}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleReplyToMessage(msg)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border border-slate-200/70 dark:border-slate-700/70 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <MessageSquareReply className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reply / Ask Details</span>
                        </button>
                      </div>

                      {msg.postType === 'found_photo_drop' && !msg.imageUrl && (
                        <button
                          type="button"
                          onClick={() => handleClaimFromChannelMessage(msg)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ShieldQuestion className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Claim &amp; Verify Ownership</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Bottom Discord-Style Photo & Message Composer */}
          <form
            onSubmit={handleSend}
            className="p-4 sm:p-6 border-t border-slate-200/70 dark:border-slate-800/80 bg-white/40 dark:bg-slate-950/40 space-y-4"
          >
            {composerError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-800 dark:text-red-300"
              >
                {composerError}
              </div>
            )}

            {/* Post Mode Segmented Controls & Photo Upload Button */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Select channel post type"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl liquid-glass-subtle"
              >
                <button
                  type="button"
                  onClick={() => setPostType('found_photo_drop')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    postType === 'found_photo_drop'
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Send Found Item Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPostType('lost_inquiry')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    postType === 'lost_inquiry'
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Ask About Lost Item
                </button>
                <button
                  type="button"
                  onClick={() => setPostType('verification_reply')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    postType === 'verification_reply'
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Reply / Share Detail
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="channel-photo-upload"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl liquid-glass-subtle text-slate-900 dark:text-slate-100 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>Upload Item Photo</span>
                  <input
                    id="channel-photo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>

                <select
                  aria-label="Select sighting location"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {PRESET_LOCATIONS.map((loc) => (
                    <option key={loc.name} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {attachedImageUrl && (
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-900 dark:text-sky-200 text-xs">
                <img
                  src={attachedImageUrl}
                  alt="Attached preview"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded object-cover"
                />
                <span className="text-[11px] font-semibold">Uploaded Photo Attached</span>
                <button
                  type="button"
                  onClick={() => {
                    setAttachedImageUrl(undefined);
                    setAttachedBase64(undefined);
                    setAttachedMime(undefined);
                  }}
                  aria-label="Remove attached photo"
                  className="p-0.5 hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Optional Found Item Title & Finder Verification Question Prompt */}
            {postType === 'found_photo_drop' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl liquid-glass-subtle">
                <div className="space-y-1">
                  <label
                    htmlFor="channel-item-title"
                    className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Found Item Title
                  </label>
                  <input
                    id="channel-item-title"
                    type="text"
                    value={itemTitleInput}
                    onChange={(e) => setItemTitleInput(e.target.value)}
                    placeholder="e.g. Silver Chronograph or AirPods Pro Case"
                    className="w-full px-3 py-1.5 text-xs rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="channel-verification-question"
                    className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Ask Verification Detail Question (For Claimants)
                  </label>
                  <input
                    id="channel-verification-question"
                    type="text"
                    value={verificationQuestionInput}
                    onChange={(e) => setVerificationQuestionInput(e.target.value)}
                    placeholder="Ask a detail only the real owner knows..."
                    className="w-full px-3 py-1.5 text-xs rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2 flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoPublishToFeed}
                      onChange={(e) => setAlsoPublishToFeed(e.target.checked)}
                      className="rounded border-slate-400 text-sky-600 focus:ring-sky-500"
                    />
                    <span>
                      Also publish this found item photo to the main Lost &amp; Found Gallery with AI Ownership Verification
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Message Input & Send Button */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
              <div className="flex-1">
                <label htmlFor="channel-message-textarea" className="sr-only">
                  Message to #{activeChannel.name}
                </label>
                <textarea
                  ref={composerTextareaRef}
                  id="channel-message-textarea"
                  rows={2}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Message #${activeChannel.name} — share where you found the item or ask about a lost belonging...`}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{isSending ? 'Posting...' : `Post to #${activeChannel.name}`}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
