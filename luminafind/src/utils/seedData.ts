import {
  AgentLogEntry,
  CommunityChannelMessage,
  ItemMatch,
  ItemReport,
  UserNotification,
} from '../types';

export const HERO_SHOWCASE_IMAGE =
  '/src/assets/images/hero_detective_optics_1796885780179.jpg';

/**
 * Legacy seed IDs to purge from any browser localStorage cache so new and
 * returning users always see a fresh, real-data-only workspace.
 */
export const LEGACY_FAKE_SEED_IDS = new Set<string>([
  'item_lost_chronograph_01',
  'item_found_chronograph_02',
  'item_lost_camera_bag_03',
  'item_found_camera_bag_04',
  'item_found_headphones_05',
  'item_lost_passport_06',
  'match_chronograph_01',
  'match_camera_bag_02',
  'notif_seed_01',
  'notif_seed_02',
  'msg_seed_01',
  'msg_seed_02',
  'msg_seed_03',
  'msg_seed_04',
  'msg_seed_05',
  'msg_seed_06',
  'msg_seed_07',
]);

export const SEED_ITEMS: ItemReport[] = [];

export const SEED_MATCHES: ItemMatch[] = [];

export const SEED_NOTIFICATIONS: UserNotification[] = [];

export const SEED_CHANNEL_MESSAGES: CommunityChannelMessage[] = [];

export const INITIAL_AGENT_LOGS: AgentLogEntry[] = [];
