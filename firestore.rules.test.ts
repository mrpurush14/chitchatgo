/**
 * Adversarial Security Rules Verification Matrix ("Dirty Dozen" Payloads)
 * Evaluates schema, identity, temporal, and state-lock invariants defined in security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update';
  authUid: string | null;
  emailVerified: boolean;
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Chat Message',
    collectionPath: 'chats/chat_1/messages/msg_1',
    operation: 'create',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { chatId: 'chat_1', senderId: 'victim_uid', text: 'Spoofed!' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'PII Cross-User Read on users_private',
    collectionPath: 'users_private/victim_uid',
    operation: 'get',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on users_public',
    collectionPath: 'users_public/attacker_uid',
    operation: 'update',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { isAdmin: true, role: 'superadmin' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Non-Member Message Read',
    collectionPath: 'chats/private_chat/messages/msg_1',
    operation: 'get',
    authUid: 'outsider_uid',
    emailVerified: true,
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Write Bypass',
    collectionPath: 'stories/story_1',
    operation: 'create',
    authUid: 'unverified_uid',
    emailVerified: false,
    payload: { id: 'story_1', authorId: 'unverified_uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning (Oversized / Invalid Characters)',
    collectionPath: `chats/${'a'.repeat(200)}`,
    operation: 'create',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { id: 'a'.repeat(200) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Story Expiry Forgery (365-day TTL)',
    collectionPath: 'stories/story_forever',
    operation: 'create',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { expiresAt: new Date(Date.now() + 365 * 86400 * 1000).toISOString() },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Ephemeral Snap Replay Attack (opened -> unopened)',
    collectionPath: 'chats/chat_1/messages/snap_1',
    operation: 'update',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { snapState: 'unopened' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    collectionPath: 'chats/chat_1/messages/msg_backdated',
    operation: 'create',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { createdAt: new Date('2020-01-01T00:00:00Z').toISOString() },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unbounded Array Resource Exhaustion',
    collectionPath: 'chats/chat_spam',
    operation: 'create',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { participantIds: Array.from({ length: 50 }, (_, i) => `u_${i}`) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Blanket List Scraping on chats',
    collectionPath: 'chats',
    operation: 'list',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned Story View Creation',
    collectionPath: 'stories/missing_story/views/attacker_uid',
    operation: 'create',
    authUid: 'attacker_uid',
    emailVerified: true,
    payload: { storyId: 'missing_story', viewerId: 'attacker_uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
];
