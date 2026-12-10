export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export enum ItemStatus {
  REPORTED = 'Reported',
  MATCHED = 'Matched',
  PENDING_VERIFICATION = 'Pending Verification',
  VERIFIED = 'Verified',
  RECOVERED = 'Recovered',
}

export type ItemType = 'lost' | 'found';

export enum AgentStage {
  VISION_INTAKE = 'Vision & Intake Agent',
  SPATIO_TEMPORAL_MATCHER = 'Spatio-Temporal & Semantic Matcher',
  OWNERSHIP_VERIFICATION = 'Ownership Verification Agent',
  RECOVERY_NOTIFICATION = 'Recovery & Notification Agent',
}

export interface ExtractedMetadata {
  category: string;
  primaryColor: string;
  secondaryColor: string;
  brandModel: string;
  distinctiveMarks: string;
  verificationTraits: string[];
  summaryReasoning: string;
}

export interface ItemReport {
  id: string;
  ownerId: string;
  reporterName: string;
  type: ItemType;
  status: ItemStatus;
  title: string;
  description: string;
  category: string;
  primaryColor?: string;
  secondaryColor?: string;
  brandModel?: string;
  distinctiveMarks?: string;
  locationName: string;
  latitude: number;
  longitude: number;
  eventTimestamp: string;
  imageUrl?: string;
  verificationTraits?: string[];
  finderQuestions?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ItemMatch {
  id: string;
  lostItemId: string;
  foundItemId: string;
  ownerId: string;
  overallScore: number;
  semanticScore: number;
  spatialScore: number;
  temporalScore: number;
  distanceKm: number;
  timeDeltaHours: number;
  reasoning: string;
  status: 'Matched' | 'Pending Verification' | 'Verified' | 'Rejected' | 'Recovered';
  challengeQuestions?: string[];
  handoffChecklist?: string[];
  handoffSummary?: string;
  verificationConfidence?: number;
  verificationReasoning?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationRecord {
  id: string;
  matchId: string;
  claimantId: string;
  verdict: 'pending' | 'verified' | 'rejected';
  confidence: number;
  reasoning: string;
  handoffSummary: string;
  handoffChecklist: string[];
  createdAt: string;
}

export interface UserNotification {
  id: string;
  recipientId: string;
  senderId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface AgentLogEntry {
  id: string;
  stage: AgentStage;
  status: 'running' | 'completed' | 'warning';
  headline: string;
  detail: string;
  timestamp: string;
  metrics?: {
    label: string;
    value: string;
  }[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

export interface ReportFormInput {
  type: ItemType;
  title: string;
  description: string;
  category: string;
  locationName: string;
  latitude: number;
  longitude: number;
  eventTimestamp: string;
  imageBase64?: string;
  imageMimeType?: string;
  imageUrl?: string;
  customVerificationDetails?: string[];
}

export type ChannelCategoryId =
  | 'general-sightings'
  | 'found-photo-drops'
  | 'timepieces-jewelry'
  | 'tech-audio-gear'
  | 'bags-keys-documents';

export interface CommunityChannelMessage {
  id: string;
  channelId: ChannelCategoryId;
  senderId: string;
  senderName: string;
  senderRole: 'Finder' | 'Owner Searching' | 'Community Detective';
  postType: 'found_photo_drop' | 'lost_inquiry' | 'verification_reply';
  message: string;
  locationName: string;
  imageUrl?: string;
  linkedItemId?: string;
  verificationQuestionPrompt?: string;
  sightedCount: number;
  helpfulCount: number;
  createdAt: string;
}
