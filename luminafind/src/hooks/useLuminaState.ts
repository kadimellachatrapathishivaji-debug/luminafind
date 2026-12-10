import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AgentLogEntry,
  ChannelCategoryId,
  CommunityChannelMessage,
  ItemMatch,
  ItemReport,
  ItemStatus,
  ReportFormInput,
  UserNotification,
  UserProfile,
} from '../types';
import {
  isFirebaseConfigured,
  loadLocalChannelMessages,
  loadLocalItems,
  loadLocalMatches,
  loadLocalNotifications,
  persistChannelMessage,
  persistItemMatch,
  persistItemReport,
  persistUserNotification,
  persistVerificationRecord,
  saveLocalChannelMessage,
  saveLocalMatch,
  saveLocalNotification,
  signInWithGoogle,
  signOutUser,
  subscribeToAuthChanges,
  subscribeToChannelMessages,
  subscribeToPublicItems,
  subscribeToUserMatches,
  subscribeToUserNotifications,
  testConnection,
  updateItemStatusInStore,
} from '../services/firebaseService';
import {
  createDirectClaimMatchForFoundItem,
  executeIntakeAndMatcherPipeline,
  executeOwnershipVerificationPipeline,
  transitionItemStatus,
} from '../agents/detectivePipeline';
import { PRESET_LOCATIONS } from '../utils/geo';
import { INITIAL_AGENT_LOGS } from '../utils/seedData';
import { sanitizeText } from '../utils/validation';

const GUEST_USER: UserProfile = {
  uid: 'guest_user',
  displayName: 'Guest User',
  email: null,
  photoURL: null,
  emailVerified: false,
};

export function useLuminaState() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('luminafind_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firestoreOnline, setFirestoreOnline] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [items, setItems] = useState<ItemReport[]>(() => loadLocalItems());
  const [matches, setMatches] = useState<ItemMatch[]>(() => loadLocalMatches());
  const [notifications, setNotifications] = useState<UserNotification[]>(() =>
    loadLocalNotifications()
  );
  const [channelMessages, setChannelMessages] = useState<CommunityChannelMessage[]>(
    () => loadLocalChannelMessages()
  );
  const [agentLogs, setAgentLogs] = useState<AgentLogEntry[]>(INITIAL_AGENT_LOGS);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('luminafind_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Test connection on boot
  useEffect(() => {
    let mounted = true;
    testConnection().then((online) => {
      if (mounted) {
        setFirestoreOnline(online);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = subscribeToAuthChanges((fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Subscribe to Firestore or Local Demo data
  const activeUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;
    const unsubItems = subscribeToPublicItems(activeUid, setItems);
    const unsubMatches = subscribeToUserMatches(activeUid, setMatches);
    const unsubNotifs = subscribeToUserNotifications(activeUid, setNotifications);
    const unsubChannels = subscribeToChannelMessages(activeUid, setChannelMessages);
    return () => {
      unsubItems();
      unsubMatches();
      unsubNotifs();
      unsubChannels();
    };
  }, [authReady, activeUid]);

  const effectiveUser = useMemo<UserProfile>(() => user || GUEST_USER, [user]);
  const isLiveAuthenticated = Boolean(user && isFirebaseConfigured && firestoreOnline);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google Sign-In popup was closed or blocked.';
      setAuthError(msg);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    await signOutUser();
  }, []);

  const appendAgentLog = useCallback((entry: AgentLogEntry) => {
    setAgentLogs((prev) => [entry, ...prev.slice(0, 15)]);
  }, []);

  const submitNewReport = useCallback(
    async (input: ReportFormInput): Promise<{ item: ItemReport; matches: ItemMatch[] }> => {
      setIsPipelineRunning(true);
      try {
        const result = await executeIntakeAndMatcherPipeline({
          input,
          existingItems: items,
          reporterUid: effectiveUser.uid,
          reporterName: effectiveUser.displayName,
          onAgentLog: appendAgentLog,
        });

        await persistItemReport(result.createdItem, isLiveAuthenticated);

        for (const match of result.discoveredMatches) {
          await persistItemMatch(match, isLiveAuthenticated);
        }

        for (const notif of result.generatedNotifications) {
          await persistUserNotification(notif, isLiveAuthenticated);
        }

        // Also broadcast found item photo drops to the Finder Lounge automatically
        if (result.createdItem.type === 'found') {
          const channelPost: CommunityChannelMessage = {
            id: `msg_auto_${Date.now()}`,
            channelId: 'found-photo-drops',
            senderId: effectiveUser.uid,
            senderName: effectiveUser.displayName,
            senderRole: 'Finder',
            postType: 'found_photo_drop',
            message: `Found Item Report: "${result.createdItem.title}" — ${result.createdItem.description}`,
            locationName: result.createdItem.locationName,
            imageUrl: result.createdItem.imageUrl,
            linkedItemId: result.createdItem.id,
            verificationQuestionPrompt:
              result.createdItem.finderQuestions?.[0] ||
              'Answer the finder’s hidden verification details to claim this item.',
            sightedCount: 1,
            helpfulCount: 1,
            createdAt: new Date().toISOString(),
          };
          await persistChannelMessage(channelPost, isLiveAuthenticated);
          setChannelMessages((prev) => [channelPost, ...prev]);
        }

        setItems((prev) => [
          result.createdItem,
          ...prev.filter((i) => i.id !== result.createdItem.id),
        ]);

        if (result.discoveredMatches.length > 0) {
          setMatches((prev) => [...result.discoveredMatches, ...prev]);
        }

        if (result.generatedNotifications.length > 0) {
          setNotifications((prev) => [...result.generatedNotifications, ...prev]);
        }

        return {
          item: result.createdItem,
          matches: result.discoveredMatches,
        };
      } finally {
        setIsPipelineRunning(false);
      }
    },
    [items, effectiveUser, appendAgentLog, isLiveAuthenticated]
  );

  /**
   * Ensures any Found item can be claimed directly (even if no pre-existing match exists)
   * by returning the existing match or creating a direct claim verification session
   * asking the finder's hidden details.
   */
  const startClaimForFoundItem = useCallback(
    (foundItem: ItemReport): ItemMatch => {
      const existingMatch = matches.find(
        (m) => m.foundItemId === foundItem.id || m.lostItemId === foundItem.id
      );
      if (existingMatch) {
        return existingMatch;
      }

      const directMatch = createDirectClaimMatchForFoundItem({
        foundItem,
        claimantUid: effectiveUser.uid,
      });
      void persistItemMatch(directMatch, isLiveAuthenticated);
      setMatches((prev) => [
        directMatch,
        ...prev.filter((m) => m.id !== directMatch.id),
      ]);
      return directMatch;
    },
    [matches, effectiveUser.uid, isLiveAuthenticated]
  );

  const submitChannelMessage = useCallback(
    async (params: {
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
    }): Promise<CommunityChannelMessage> => {
      const cleanMessage = sanitizeText(params.message, 800);
      const cleanLocation =
        sanitizeText(params.locationName, 140) || PRESET_LOCATIONS[0].name;
      const cleanQuestion = params.verificationQuestionPrompt
        ? sanitizeText(params.verificationQuestionPrompt, 240)
        : undefined;

      let linkedItemId: string | undefined = undefined;

      // If user drops a Found Item Photo and wants it in the main feed for ownership verification
      if (params.postType === 'found_photo_drop' && params.alsoPublishToFeed) {
        const presetLoc =
          PRESET_LOCATIONS.find((l) => l.name === cleanLocation) ||
          PRESET_LOCATIONS[0];
        const derivedTitle =
          sanitizeText(params.itemTitle || '', 120) ||
          cleanMessage.slice(0, 56) ||
          'Found Belonging Photo Drop';
        const derivedDescription =
          cleanMessage.length >= 10
            ? cleanMessage
            : `${cleanMessage} — Reported via Community Finder Lounge at ${cleanLocation}.`;

        const reportRes = await executeIntakeAndMatcherPipeline({
          input: {
            type: 'found',
            title: derivedTitle.length >= 3 ? derivedTitle : 'Found Item Report',
            description: derivedDescription,
            category: params.category || 'Timepieces',
            locationName: cleanLocation,
            latitude: presetLoc.latitude,
            longitude: presetLoc.longitude,
            eventTimestamp: new Date().toISOString(),
            imageUrl: params.imageUrl,
            imageBase64: params.imageBase64,
            imageMimeType: params.imageMimeType,
            customVerificationDetails: cleanQuestion ? [cleanQuestion] : undefined,
          },
          existingItems: items,
          reporterUid: effectiveUser.uid,
          reporterName: effectiveUser.displayName,
          onAgentLog: appendAgentLog,
        });

        await persistItemReport(reportRes.createdItem, isLiveAuthenticated);
        setItems((prev) => [
          reportRes.createdItem,
          ...prev.filter((i) => i.id !== reportRes.createdItem.id),
        ]);
        if (reportRes.discoveredMatches.length > 0) {
          for (const m of reportRes.discoveredMatches) {
            await persistItemMatch(m, isLiveAuthenticated);
          }
          setMatches((prev) => [...reportRes.discoveredMatches, ...prev]);
        }
        linkedItemId = reportRes.createdItem.id;
      }

      const newMsg: CommunityChannelMessage = {
        id: `msg_${Date.now()}`,
        channelId: params.channelId,
        senderId: effectiveUser.uid,
        senderName: effectiveUser.displayName,
        senderRole:
          params.postType === 'found_photo_drop'
            ? 'Finder'
            : params.postType === 'lost_inquiry'
            ? 'Owner Searching'
            : 'Community Detective',
        postType: params.postType,
        message: cleanMessage,
        locationName: cleanLocation,
        imageUrl: params.imageUrl,
        linkedItemId,
        verificationQuestionPrompt: cleanQuestion,
        sightedCount: 1,
        helpfulCount: 1,
        createdAt: new Date().toISOString(),
      };

      await persistChannelMessage(newMsg, isLiveAuthenticated);
      setChannelMessages((prev) => [newMsg, ...prev]);
      return newMsg;
    },
    [items, effectiveUser, appendAgentLog, isLiveAuthenticated]
  );

  const reactToChannelMessage = useCallback(
    (messageId: string, reactionType: 'sighted' | 'helpful') => {
      setChannelMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          const updated: CommunityChannelMessage = {
            ...m,
            sightedCount:
              reactionType === 'sighted' ? m.sightedCount + 1 : m.sightedCount,
            helpfulCount:
              reactionType === 'helpful' ? m.helpfulCount + 1 : m.helpfulCount,
          };
          saveLocalChannelMessage(updated);
          return updated;
        })
      );
    },
    []
  );

  const verifyMatchOwnership = useCallback(
    async (params: {
      matchId: string;
      questions: string[];
      answers: string[];
    }) => {
      const targetMatch = matches.find((m) => m.id === params.matchId);
      if (!targetMatch) {
        throw new Error('Match record not found.');
      }

      const lostItem =
        items.find((i) => i.id === targetMatch.lostItemId) || items[0];
      const foundItem =
        items.find((i) => i.id === targetMatch.foundItemId) || items[1] || items[0];

      setIsPipelineRunning(true);
      try {
        const res = await executeOwnershipVerificationPipeline({
          match: targetMatch,
          lostItem,
          foundItem,
          questions: params.questions,
          answers: params.answers,
          claimantUid: effectiveUser.uid,
          onAgentLog: appendAgentLog,
        });

        saveLocalMatch(res.updatedMatch);
        await updateItemStatusInStore(
          res.updatedLostItem.id,
          res.updatedLostItem.status,
          isLiveAuthenticated
        );
        await updateItemStatusInStore(
          res.updatedFoundItem.id,
          res.updatedFoundItem.status,
          isLiveAuthenticated
        );
        await persistVerificationRecord(res.verificationRecord, isLiveAuthenticated);
        await persistUserNotification(res.notification, isLiveAuthenticated);

        setMatches((prev) =>
          prev.map((m) => (m.id === res.updatedMatch.id ? res.updatedMatch : m))
        );
        setItems((prev) =>
          prev.map((item) => {
            if (item.id === res.updatedLostItem.id) return res.updatedLostItem;
            if (item.id === res.updatedFoundItem.id) return res.updatedFoundItem;
            return item;
          })
        );
        setNotifications((prev) => [res.notification, ...prev]);

        return res;
      } finally {
        setIsPipelineRunning(false);
      }
    },
    [matches, items, effectiveUser.uid, appendAgentLog, isLiveAuthenticated]
  );

  const markItemRecovered = useCallback(
    async (matchOrItemId: string) => {
      const relatedMatch = matches.find(
        (m) =>
          m.id === matchOrItemId ||
          m.lostItemId === matchOrItemId ||
          m.foundItemId === matchOrItemId
      );

      const targetIds = new Set<string>();
      if (relatedMatch) {
        targetIds.add(relatedMatch.lostItemId);
        targetIds.add(relatedMatch.foundItemId);
        const updatedMatch: ItemMatch = {
          ...relatedMatch,
          status: 'Recovered',
          updatedAt: new Date().toISOString(),
        };
        saveLocalMatch(updatedMatch);
        setMatches((prev) =>
          prev.map((m) => (m.id === updatedMatch.id ? updatedMatch : m))
        );
      } else {
        targetIds.add(matchOrItemId);
      }

      for (const id of targetIds) {
        await updateItemStatusInStore(id, ItemStatus.RECOVERED, isLiveAuthenticated);
      }

      setItems((prev) =>
        prev.map((item) =>
          targetIds.has(item.id)
            ? transitionItemStatus(item, ItemStatus.RECOVERED)
            : item
        )
      );

      const recoveredItem = items.find((i) => targetIds.has(i.id));
      const notif: UserNotification = {
        id: `notif_rec_${Date.now()}`,
        recipientId: effectiveUser.uid,
        senderId: effectiveUser.uid,
        title: `Case Closed & Recovered: "${recoveredItem?.title || 'Matched Item'}"`,
        message:
          'Recovery & Notification Agent recorded final handoff completion and updated item status to Recovered.',
        read: false,
        createdAt: new Date().toISOString(),
      };
      saveLocalNotification(notif);
      setNotifications((prev) => [notif, ...prev]);
    },
    [matches, items, effectiveUser.uid, isLiveAuthenticated]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  return {
    theme,
    toggleTheme,
    user,
    effectiveUser,
    isLiveAuthenticated,
    firestoreOnline,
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
  };
}
