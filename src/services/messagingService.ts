import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createSafeId,
  db,
  handleFirestoreError,
  hashEmailSha256,
  OperationType,
} from '../lib/firebase';
import {
  ChatMessage,
  ChatThread,
  EmailDirectoryEntry,
  MessageKind,
  StoryView,
  TempStory,
  UserPrivate,
  UserPublic,
  VALIDATION_LIMITS,
} from '../types/chat';

export const GENERATED_SHOWCASE_ASSETS = {
  avatarMaya: '/src/assets/images/avatar_maya_1797273145480.jpg',
  avatarLeo: '/src/assets/images/avatar_leo_1797273145684.jpg',
  storyCafe: '/src/assets/images/story_golden_hour_cafe_1797273144471.jpg',
  storyRooftop: '/src/assets/images/story_sunset_rooftop_1797273145755.jpg',
  storyCoastal: '/src/assets/images/story_coastal_drive_1797273146252.jpg',
} as const;

export function subscribeMyChats(
  uid: string,
  onData: (chats: ChatThread[]) => void
): () => void {
  const path = 'chats';
  const q = query(
    collection(db, path),
    where('participantIds', 'array-contains', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ ...(d.data() as ChatThread), id: d.id }));
      list.sort((a, b) => {
        const aPinned = a.pinnedBy?.includes(uid) ? 1 : 0;
        const bPinned = b.pinnedBy?.includes(uid) ? 1 : 0;
        if (aPinned !== bPinned) return bPinned - aPinned;
        const aMs = a.lastMessageAt?.toMillis?.() ?? 0;
        const bMs = b.lastMessageAt?.toMillis?.() ?? 0;
        return bMs - aMs;
      });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeChatMessages(
  chatId: string,
  onData: (messages: ChatMessage[]) => void
): () => void {
  const path = `chats/${chatId}/messages`;
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as Omit<ChatMessage, 'id'>), id: d.id }))
        .reverse();
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeActiveStories(
  onData: (stories: TempStory[]) => void
): () => void {
  const path = 'stories';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'friends'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const nowMs = Date.now();
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as TempStory), id: d.id }))
        .filter((s) => (s.expiresAt?.toMillis?.() ?? 0) > nowMs)
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeContacts(
  onData: (users: UserPublic[]) => void
): () => void {
  const path = 'users_public';
  const q = query(
    collection(db, path),
    where('isDiscoverable', '==', true),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const users = snapshot.docs.map((d) => d.data() as UserPublic);
      users.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
      onData(users);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function startOrOpenDirectChat(
  currentUser: UserPublic,
  peer: UserPublic
): Promise<string> {
  const sorted = [currentUser.uid, peer.uid].sort();
  const chatId =
    currentUser.uid === peer.uid
      ? `self_${currentUser.uid}`
      : `dm_${sorted[0]}_${sorted[1]}`.slice(0, VALIDATION_LIMITS.ID_MAX);

  const path = `chats/${chatId}`;
  try {
    const ref = doc(db, 'chats', chatId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return chatId;
    }

    const participantIds =
      currentUser.uid === peer.uid ? [currentUser.uid] : [currentUser.uid, peer.uid];

    await setDoc(ref, {
      id: chatId,
      type: 'direct',
      participantIds,
      peerTitle:
        currentUser.uid === peer.uid
          ? 'Saved Notes'
          : peer.displayName.slice(0, VALIDATION_LIMITS.PEER_TITLE_MAX),
      peerAvatar: (peer.photoURL || '').slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX),
      peerUid: peer.uid,
      lastMessageText: 'Say hello or send a quick snap',
      lastMessageKind: 'text',
      lastMessageSenderId: currentUser.uid,
      lastMessageRead: true,
      lastMessageAt: serverTimestamp(),
      streakCount: 1,
      pinnedBy: [],
      createdBy: currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return chatId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendChatMessage(params: {
  chat: ChatThread;
  sender: UserPublic;
  kind: MessageKind;
  text: string;
  mediaUrl?: string;
  snapDurationSec?: number;
  voiceDurationSec?: number;
  replyTo?: { id: string; text: string; senderName: string } | null;
}): Promise<void> {
  const {
    chat,
    sender,
    kind,
    text,
    mediaUrl = '',
    snapDurationSec = 0,
    voiceDurationSec = 0,
    replyTo = null,
  } = params;

  const msgId = createSafeId('msg');
  const msgPath = `chats/${chat.id}/messages/${msgId}`;

  const cleanText = text.trim().slice(0, VALIDATION_LIMITS.MESSAGE_TEXT_MAX);
  const cleanMedia = mediaUrl.slice(0, VALIDATION_LIMITS.MEDIA_URL_MAX);
  const isSnap = kind === 'snap';

  const previewText =
    kind === 'snap'
      ? `Tap to view snap (${snapDurationSec || 5}s)`
      : kind === 'voice'
      ? `Voice message · ${voiceDurationSec}s`
      : kind === 'call'
      ? cleanText || 'Online call'
      : kind === 'image'
      ? cleanText || 'Photo'
      : cleanText;

  try {
    const batch = writeBatch(db);
    const msgRef = doc(db, 'chats', chat.id, 'messages', msgId);
    batch.set(msgRef, {
      chatId: chat.id,
      senderId: sender.uid,
      senderName: sender.displayName.slice(0, VALIDATION_LIMITS.PEER_TITLE_MAX),
      kind,
      text: cleanText,
      mediaUrl: cleanMedia,
      snapDurationSec: isSnap ? Math.min(30, Math.max(1, snapDurationSec || 5)) : 0,
      snapState: isSnap ? 'unopened' : 'none',
      replyToId: replyTo ? replyTo.id.slice(0, VALIDATION_LIMITS.ID_MAX) : '',
      replyToText: replyTo ? replyTo.text.slice(0, VALIDATION_LIMITS.REPLY_TEXT_MAX) : '',
      replyToSender: replyTo ? replyTo.senderName.slice(0, VALIDATION_LIMITS.PEER_TITLE_MAX) : '',
      reaction: '',
      voiceDurationSec: kind === 'voice' ? Math.min(120, Math.max(1, voiceDurationSec)) : 0,
      readByPeer: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const chatRef = doc(db, 'chats', chat.id);
    const nextStreak =
      chat.lastMessageSenderId && chat.lastMessageSenderId !== sender.uid
        ? Math.min(9999, (chat.streakCount || 0) + 1)
        : chat.streakCount || 1;

    batch.update(chatRef, {
      lastMessageText: previewText.slice(0, VALIDATION_LIMITS.LAST_MESSAGE_TEXT_MAX),
      lastMessageKind: kind,
      lastMessageSenderId: sender.uid,
      lastMessageRead: false,
      lastMessageAt: serverTimestamp(),
      streakCount: nextStreak,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, msgPath);
  }
}

export async function markEphemeralSnapOpened(
  chatId: string,
  messageId: string
): Promise<void> {
  const path = `chats/${chatId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'chats', chatId, 'messages', messageId), {
      snapState: 'opened',
      mediaUrl: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleMessageReaction(
  chatId: string,
  messageId: string,
  nextReaction: string
): Promise<void> {
  const path = `chats/${chatId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'chats', chatId, 'messages', messageId), {
      reaction: nextReaction.slice(0, 16),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markChatAsRead(
  chat: ChatThread,
  currentUid: string,
  unreadPeerMessageIds: string[]
): Promise<void> {
  if (!chat.lastMessageRead && chat.lastMessageSenderId !== currentUid) {
    try {
      await updateDoc(doc(db, 'chats', chat.id), {
        lastMessageRead: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chat.id}`);
    }
  }

  if (unreadPeerMessageIds.length > 0) {
    try {
      const batch = writeBatch(db);
      unreadPeerMessageIds.slice(0, 20).forEach((msgId) => {
        batch.update(doc(db, 'chats', chat.id, 'messages', msgId), {
          readByPeer: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chat.id}/messages`);
    }
  }
}

export async function togglePinChat(
  chat: ChatThread,
  uid: string
): Promise<void> {
  const path = `chats/${chat.id}`;
  const currentPins = Array.isArray(chat.pinnedBy) ? chat.pinnedBy : [];
  const isPinned = currentPins.includes(uid);
  const nextPins = isPinned
    ? currentPins.filter((id) => id !== uid)
    : [...currentPins, uid].slice(0, 2);

  try {
    await updateDoc(doc(db, 'chats', chat.id), {
      pinnedBy: nextPins,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createTemporaryStory(params: {
  author: UserPublic;
  caption: string;
  mediaUrl: string;
  bgGradient: string;
}): Promise<string> {
  const storyId = createSafeId('story');
  const path = `stories/${storyId}`;
  const expiresAt = Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000);

  try {
    await setDoc(doc(db, 'stories', storyId), {
      id: storyId,
      authorId: params.author.uid,
      authorName: params.author.displayName.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      authorAvatar: (params.author.photoURL || '').slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX),
      caption: params.caption.trim().slice(0, VALIDATION_LIMITS.STORY_CAPTION_MAX),
      mediaUrl: params.mediaUrl.slice(0, VALIDATION_LIMITS.MEDIA_URL_MAX),
      bgGradient: params.bgGradient.slice(0, VALIDATION_LIMITS.BG_GRADIENT_MAX),
      visibility: 'friends',
      isShowcase: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      expiresAt,
    });
    return storyId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function recordStoryView(
  storyId: string,
  viewer: UserPublic,
  reaction?: string
): Promise<void> {
  const path = `stories/${storyId}/views/${viewer.uid}`;
  try {
    const viewRef = doc(db, 'stories', storyId, 'views', viewer.uid);
    const snap = await getDoc(viewRef);
    if (!snap.exists()) {
      await setDoc(viewRef, {
        storyId,
        viewerId: viewer.uid,
        viewerName: viewer.displayName.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
        viewerAvatar: (viewer.photoURL || '').slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX),
        reaction: (reaction || '').slice(0, 16),
        viewedAt: serverTimestamp(),
      });
    } else if (reaction !== undefined) {
      await updateDoc(viewRef, {
        reaction: reaction.slice(0, 16),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeStoryViews(
  storyId: string,
  onData: (views: StoryView[]) => void
): () => void {
  const path = `stories/${storyId}/views`;
  const q = query(collection(db, path), orderBy('viewedAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ ...(d.data() as Omit<StoryView, 'id'>), id: d.id })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function deleteTemporaryStory(storyId: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Seeds starter showcase threads and 24-hour temporary stories once when requested by the user.
 */
export async function seedStarterWorkspace(user: UserPublic): Promise<void> {
  const uid = user.uid;
  const mayaChatId = `showcase_maya_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);
  const leoChatId = `showcase_leo_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);
  const story1Id = `showcase_story_cafe_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);
  const story2Id = `showcase_story_rooftop_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);
  const story3Id = `showcase_story_coast_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);

  const expires24h = Timestamp.fromMillis(Date.now() + 23 * 60 * 60 * 1000);

  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'chats', mayaChatId), {
      id: mayaChatId,
      type: 'showcase',
      participantIds: [uid],
      peerTitle: 'Maya Lin',
      peerAvatar: GENERATED_SHOWCASE_ASSETS.avatarMaya,
      peerUid: '',
      lastMessageText: 'Tap to view snap (6s)',
      lastMessageKind: 'snap',
      lastMessageSenderId: uid,
      lastMessageRead: false,
      lastMessageAt: serverTimestamp(),
      streakCount: 14,
      pinnedBy: [uid],
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const m1 = `m1_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);
    const m2 = `m2_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);
    const m3 = `m3_${uid}`.slice(0, VALIDATION_LIMITS.ID_MAX);

    batch.set(doc(db, 'chats', mayaChatId, 'messages', m1), {
      chatId: mayaChatId,
      senderId: uid,
      senderName: 'Maya Lin',
      kind: 'text',
      text: 'Morning! Just grabbed matcha on Valencia — are we still on for the rooftop sunset?',
      mediaUrl: '',
      snapDurationSec: 0,
      snapState: 'none',
      replyToId: '',
      replyToText: '',
      replyToSender: '',
      reaction: '❤️',
      voiceDurationSec: 0,
      readByPeer: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'chats', mayaChatId, 'messages', m2), {
      chatId: mayaChatId,
      senderId: uid,
      senderName: 'Maya Lin',
      kind: 'snap',
      text: 'Coffee run view before it vanishes!',
      mediaUrl: GENERATED_SHOWCASE_ASSETS.storyCafe,
      snapDurationSec: 6,
      snapState: 'unopened',
      replyToId: '',
      replyToText: '',
      replyToSender: '',
      reaction: '',
      voiceDurationSec: 0,
      readByPeer: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'chats', leoChatId), {
      id: leoChatId,
      type: 'showcase',
      participantIds: [uid],
      peerTitle: 'Leo Vance',
      peerAvatar: GENERATED_SHOWCASE_ASSETS.avatarLeo,
      peerUid: '',
      lastMessageText: 'Voice message · 12s',
      lastMessageKind: 'voice',
      lastMessageSenderId: uid,
      lastMessageRead: true,
      lastMessageAt: serverTimestamp(),
      streakCount: 7,
      pinnedBy: [],
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'chats', leoChatId, 'messages', m3), {
      chatId: leoChatId,
      senderId: uid,
      senderName: 'Leo Vance',
      kind: 'voice',
      text: 'Heading up Highway 1 right now — coastal fog finally cleared!',
      mediaUrl: '',
      snapDurationSec: 0,
      snapState: 'none',
      replyToId: '',
      replyToText: '',
      replyToSender: '',
      reaction: '🔥',
      voiceDurationSec: 12,
      readByPeer: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'stories', story1Id), {
      id: story1Id,
      authorId: uid,
      authorName: 'Maya Lin',
      authorAvatar: GENERATED_SHOWCASE_ASSETS.avatarMaya,
      caption: 'Morning matcha & fresh croissants in the sun',
      mediaUrl: GENERATED_SHOWCASE_ASSETS.storyCafe,
      bgGradient: 'from-pink-500 via-rose-500 to-amber-400',
      visibility: 'friends',
      isShowcase: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      expiresAt: expires24h,
    });

    batch.set(doc(db, 'stories', story2Id), {
      id: story2Id,
      authorId: uid,
      authorName: 'Maya Lin',
      authorAvatar: GENERATED_SHOWCASE_ASSETS.avatarMaya,
      caption: 'Golden hour string lights on the terrace',
      mediaUrl: GENERATED_SHOWCASE_ASSETS.storyRooftop,
      bgGradient: 'from-amber-500 to-rose-700',
      visibility: 'friends',
      isShowcase: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      expiresAt: expires24h,
    });

    batch.set(doc(db, 'stories', story3Id), {
      id: story3Id,
      authorId: uid,
      authorName: 'Leo Vance',
      authorAvatar: GENERATED_SHOWCASE_ASSETS.avatarLeo,
      caption: 'Highway 1 coast before dusk',
      mediaUrl: GENERATED_SHOWCASE_ASSETS.storyCoastal,
      bgGradient: 'from-sky-600 to-indigo-800',
      visibility: 'friends',
      isShowcase: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      expiresAt: expires24h,
    });

    batch.update(doc(db, 'users_private', uid), {
      seededStarter: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'starter_workspace');
  }
}

/**
 * Exact-match Gmail lookup using privacy-preserving SHA-256 hash in email_directory.
 */
export async function lookupUserByGmail(emailInput: string): Promise<UserPublic | null> {
  const normalized = emailInput.trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) return null;

  const emailHash = await hashEmailSha256(normalized);
  const path = `email_directory/${emailHash}`;
  try {
    const dirSnap = await getDoc(doc(db, 'email_directory', emailHash));
    if (!dirSnap.exists()) return null;
    const entry = dirSnap.data() as EmailDirectoryEntry;
    if (!entry.isDiscoverable) return null;

    const pubSnap = await getDoc(doc(db, 'users_public', entry.uid));
    if (pubSnap.exists()) {
      return pubSnap.data() as UserPublic;
    }

    return {
      uid: entry.uid,
      veloId: entry.veloId,
      displayName: entry.displayName,
      handle: entry.handle,
      photoURL: entry.photoURL,
      bio: 'Verified Google Account on ChitChat Go',
      isDiscoverable: entry.isDiscoverable,
      isOnline: false,
      lastSeenAt: entry.updatedAt,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * Admin-only subscription for rkassociates.business@gmail.com to audit registered Google accounts.
 */
export function subscribeAdminUsersPrivate(
  onData: (users: UserPrivate[]) => void
): () => void {
  const path = 'users_private';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as UserPrivate);
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeAdminUsersPublic(
  onData: (users: UserPublic[]) => void
): () => void {
  const path = 'users_public';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as UserPublic);
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

