import { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'rkassociates.business@gmail.com';

export const VALIDATION_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  VELO_ID_MIN: 4,
  VELO_ID_MAX: 24,
  VELO_ID_PATTERN: /^[A-Za-z0-9_-]+$/,
  DISPLAY_NAME_MAX: 60,
  HANDLE_MIN: 2,
  HANDLE_MAX: 32,
  HANDLE_PATTERN: /^[a-z0-9_]+$/,
  BIO_MAX: 140,
  PHOTO_URL_MAX: 500,
  EMAIL_MAX: 254,
  QUICK_REPLIES_MAX_ITEMS: 6,
  QUICK_REPLY_MAX_LEN: 48,
  PEER_TITLE_MAX: 80,
  LAST_MESSAGE_TEXT_MAX: 240,
  MESSAGE_TEXT_MAX: 1000,
  MEDIA_URL_MAX: 120000,
  REPLY_TEXT_MAX: 160,
  STORY_CAPTION_MAX: 200,
  BG_GRADIENT_MAX: 80,
  SDP_MAX: 24000,
  CANDIDATE_MAX: 1000,
  SDP_MID_MAX: 64,
} as const;

export const DEFAULT_QUICK_REPLIES = [
  'Omw bestie ✨',
  'Spill the tea ☕️',
  'Wait fr?! 😂',
  'Send a snap 📸',
  'Love this 🫶',
  'Call me! 💜',
];

export type MessageKind = 'text' | 'snap' | 'image' | 'voice' | 'story_reply' | 'call';
export type SnapState = 'none' | 'unopened' | 'opened';
export type ChatType = 'direct' | 'showcase';
export type CallType = 'audio' | 'video';
export type CallStatus = 'ringing' | 'connected' | 'ended' | 'declined' | 'missed';

export interface UserPublic {
  uid: string;
  veloId?: string;
  displayName: string;
  handle: string;
  photoURL: string;
  bio: string;
  isDiscoverable: boolean;
  isOnline: boolean;
  lastSeenAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPrivate {
  uid: string;
  email: string;
  veloId?: string;
  handle?: string;
  quickReplies: string[];
  seededStarter: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EmailDirectoryEntry {
  emailHash: string;
  uid: string;
  veloId: string;
  displayName: string;
  handle: string;
  photoURL: string;
  isDiscoverable: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatThread {
  id: string;
  type: ChatType;
  participantIds: string[];
  peerTitle: string;
  peerAvatar: string;
  peerUid: string;
  lastMessageText: string;
  lastMessageKind: MessageKind;
  lastMessageSenderId: string;
  lastMessageRead: boolean;
  lastMessageAt: Timestamp;
  streakCount: number;
  pinnedBy: string[];
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  kind: MessageKind;
  text: string;
  mediaUrl: string;
  snapDurationSec: number;
  snapState: SnapState;
  replyToId: string;
  replyToText: string;
  replyToSender: string;
  reaction: string;
  voiceDurationSec: number;
  readByPeer: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TempStory {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  caption: string;
  mediaUrl: string;
  bgGradient: string;
  visibility: 'friends';
  isShowcase: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  expiresAt: Timestamp;
}

export interface StoryView {
  id: string;
  storyId: string;
  viewerId: string;
  viewerName: string;
  viewerAvatar: string;
  reaction: string;
  viewedAt: Timestamp;
}

export interface CallSession {
  id: string;
  chatId: string;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  calleeId: string;
  calleeName: string;
  calleeAvatar: string;
  participantIds: string[];
  callType: CallType;
  status: CallStatus;
  offerSdp: string;
  answerSdp: string;
  durationSec: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface IceCandidateDoc {
  senderId: string;
  candidate: string;
  sdpMid: string;
  sdpMLineIndex: number;
  createdAt: Timestamp;
}
