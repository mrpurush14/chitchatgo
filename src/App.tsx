/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Clock,
  MessageCircle,
  Moon,
  Palette,
  Phone,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { Avatar } from './components/Avatar';
import { BrandLogo } from './components/BrandLogo';
import { ActiveCallRequest, CallOverlayModal } from './components/CallOverlayModal';
import { CallsView } from './components/CallsView';
import { ChatFilter, ChatSidebar } from './components/ChatSidebar';
import { ChatThreadView } from './components/ChatThreadView';
import { ContactsView } from './components/ContactsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirstTimeIdModal } from './components/FirstTimeIdModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { SnapComposerModal } from './components/SnapComposerModal';
import { StoriesDiscoverView } from './components/StoriesDiscoverView';
import { StoryGroup } from './components/StoriesStrip';
import { StoryViewerModal } from './components/StoryViewerModal';
import { FirebaseProvider, useFirebase } from './context/FirebaseContext';
import { COLOR_SHADE_LIST, COLOR_SHADE_THEMES, ColorShadeId } from './lib/colorShades';
import { subscribeMyCalls } from './services/callService';
import {
  seedStarterWorkspace,
  sendChatMessage,
  startOrOpenDirectChat,
  subscribeActiveStories,
  subscribeChatMessages,
  subscribeContacts,
  subscribeMyChats,
} from './services/messagingService';
import {
  CallSession,
  CallType,
  ChatMessage,
  ChatThread,
  DEFAULT_QUICK_REPLIES,
  TempStory,
  UserPublic,
} from './types/chat';

type NavTab = 'chats' | 'calls' | 'stories' | 'contacts';

function ChitChatWorkspace({
  darkMode,
  onToggleDark,
  shadeId,
  onSelectShade,
}: {
  darkMode: boolean;
  onToggleDark: () => void;
  shadeId: ColorShadeId;
  onSelectShade: (id: ColorShadeId) => void;
}) {
  const {
    user,
    authReady,
    userPublic,
    userPrivate,
    isFirstTimeSetup,
    dismissFirstTimeSetup,
    authError,
    signInWithGoogle,
    signOutUser,
    updateProfileInfo,
    updateQuickReplies,
  } = useFirebase();

  const shade = COLOR_SHADE_THEMES[shadeId];

  const [activeTab, setActiveTab] = useState<NavTab>('chats');
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [stories, setStories] = useState<TempStory[]>([]);
  const [contacts, setContacts] = useState<UserPublic[]>([]);
  const [calls, setCalls] = useState<CallSession[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<ChatFilter>('all');
  const [viewedStoryIds, setViewedStoryIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('velo_viewed_stories');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  // Calling & Modals
  const [activeCall, setActiveCall] = useState<ActiveCallRequest | null>(null);
  const [dismissedCallIds, setDismissedCallIds] = useState<Set<string>>(() => new Set());
  const [showShadeMenu, setShowShadeMenu] = useState(false);

  const [snapModal, setSnapModal] = useState<{
    open: boolean;
    mode: 'snap' | 'story';
    chatId?: string | null;
  }>({ open: false, mode: 'snap' });
  const [activeStoryGroup, setActiveStoryGroup] = useState<StoryGroup | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [seedingStarter, setSeedingStarter] = useState(false);

  // Subscribe to chats, calls, active stories, and discoverable contacts when signed in
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;

    const unsubChats = subscribeMyChats(uid, (list) => {
      setChats(list);
      setSelectedChatId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return window.innerWidth >= 1024 ? list[0]?.id || null : null;
      });
    });
    const unsubStories = subscribeActiveStories(setStories);
    const unsubContacts = subscribeContacts(setContacts);
    const unsubCalls = subscribeMyCalls(uid, setCalls);

    return () => {
      unsubChats();
      unsubStories();
      unsubContacts();
      unsubCalls();
    };
  }, [authReady, user?.uid]);

  // Subscribe to messages for selected chat
  useEffect(() => {
    if (!authReady || !user?.uid || !selectedChatId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeChatMessages(selectedChatId, setMessages);
    return unsub;
  }, [authReady, user?.uid, selectedChatId]);

  const contactsMap = useMemo(() => {
    const map: Record<string, UserPublic> = {};
    contacts.forEach((c) => {
      map[c.uid] = c;
    });
    return map;
  }, [contacts]);

  const storyGroups = useMemo<StoryGroup[]>(() => {
    const grouped = new Map<string, StoryGroup>();
    stories.forEach((s) => {
      const authorKey = s.isShowcase ? `showcase_${s.authorName}` : s.authorId;
      const existing = grouped.get(authorKey);
      const isViewed = viewedStoryIds.has(s.id);
      if (existing) {
        existing.stories.push(s);
        if (!isViewed) existing.hasUnviewed = true;
      } else {
        grouped.set(authorKey, {
          authorKey,
          authorId: s.authorId,
          authorName: s.authorName,
          authorAvatar: s.authorAvatar,
          stories: [s],
          hasUnviewed: !isViewed,
        });
      }
    });
    return Array.from(grouped.values());
  }, [stories, viewedStoryIds]);

  const markGroupViewed = (group: StoryGroup) => {
    setViewedStoryIds((prev) => {
      const next = new Set(prev);
      group.stories.forEach((s) => next.add(s.id));
      try {
        localStorage.setItem('velo_viewed_stories', JSON.stringify(Array.from(next).slice(-100)));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const handleOpenStoryGroup = (group: StoryGroup) => {
    setActiveStoryGroup(group);
    markGroupViewed(group);
  };

  const handleReplyToStory = async (story: TempStory, replyText: string) => {
    if (!userPublic) return;

    let targetChat = chats.find(
      (c) =>
        (story.isShowcase && c.peerTitle.toLowerCase() === story.authorName.toLowerCase()) ||
        (!story.isShowcase && c.type === 'direct' && c.participantIds.includes(story.authorId))
    );

    if (!targetChat && !story.isShowcase) {
      const peer = contactsMap[story.authorId] || {
        uid: story.authorId,
        displayName: story.authorName,
        handle: 'friend',
        photoURL: story.authorAvatar,
        bio: '',
        isDiscoverable: true,
        isOnline: false,
        lastSeenAt: story.createdAt,
        createdAt: story.createdAt,
        updatedAt: story.createdAt,
      };
      const newChatId = await startOrOpenDirectChat(userPublic, peer);
      targetChat = {
        id: newChatId,
        type: 'direct',
        participantIds: [userPublic.uid, story.authorId],
        peerTitle: story.authorName,
        peerAvatar: story.authorAvatar,
        peerUid: story.authorId,
        lastMessageText: '',
        lastMessageKind: 'story_reply',
        lastMessageSenderId: userPublic.uid,
        lastMessageRead: false,
        lastMessageAt: story.createdAt,
        streakCount: 1,
        pinnedBy: [],
        createdBy: userPublic.uid,
        createdAt: story.createdAt,
        updatedAt: story.createdAt,
      };
    }

    if (!targetChat) return;

    await sendChatMessage({
      chat: targetChat,
      sender: userPublic,
      kind: 'story_reply',
      text: replyText,
      replyTo: {
        id: story.id,
        text: story.caption || '24h Story',
        senderName: story.authorName,
      },
    });
    setActiveTab('chats');
    setSelectedChatId(targetChat.id);
  };

  const handleSeedStarter = async () => {
    if (!userPublic || seedingStarter) return;
    setSeedingStarter(true);
    try {
      await seedStarterWorkspace(userPublic);
    } finally {
      setSeedingStarter(false);
    }
  };

  const handleStartChatWithContact = async (peer: UserPublic) => {
    if (!userPublic) return;
    const chatId = await startOrOpenDirectChat(userPublic, peer);
    setActiveTab('chats');
    setSelectedChatId(chatId);
  };

  const handleStartCall = async (
    peer: UserPublic,
    callType: CallType,
    existingChatId?: string
  ) => {
    if (!userPublic || peer.uid === userPublic.uid || activeCall) return;
    const chatId = existingChatId || (await startOrOpenDirectChat(userPublic, peer));
    setActiveCall({
      mode: 'outgoing',
      peer,
      callType,
      chatId,
    });
  };

  const handleLogCallInChat = async (chatId: string, summary: string) => {
    if (!userPublic) return;
    const targetChat = chats.find((c) => c.id === chatId);
    if (!targetChat) return;
    await sendChatMessage({
      chat: targetChat,
      sender: userPublic,
      kind: 'call',
      text: summary,
    });
  };

  if (!authReady) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${shade.appCanvas}`}>
        <div className="text-center space-y-3 flex flex-col items-center">
          <BrandLogo />
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Warming up your ChitChat Go space...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !userPublic) {
    return (
      <AuthGate
        onSignIn={signInWithGoogle}
        authError={authError}
        darkMode={darkMode}
        onToggleDark={onToggleDark}
        shade={shade}
        shadeId={shadeId}
        onSelectShade={onSelectShade}
      />
    );
  }

  const selectedChat = chats.find((c) => c.id === selectedChatId) || null;
  const unreadThreadsCount = chats.filter(
    (c) => !c.lastMessageRead && c.lastMessageSenderId !== userPublic.uid
  ).length;

  const incomingRingingCall = !activeCall
    ? calls.find(
        (c) =>
          c.calleeId === userPublic.uid &&
          c.status === 'ringing' &&
          !dismissedCallIds.has(c.id)
      ) || null
    : null;

  const callModalRequest: ActiveCallRequest | null =
    activeCall || (incomingRingingCall ? { mode: 'incoming', call: incomingRingingCall } : null);

  const missedCallsCount = calls.filter(
    (c) => c.calleeId === userPublic.uid && c.status === 'missed'
  ).length;

  const peerProfileForSelected =
    selectedChat && selectedChat.type === 'direct'
      ? contactsMap[
          selectedChat.participantIds.find((id) => id !== userPublic.uid) || userPublic.uid
        ]
      : undefined;

  const activeStoryForSelected = selectedChat
    ? storyGroups.find((g) => {
        const otherUid =
          selectedChat.type === 'direct'
            ? selectedChat.participantIds.find((id) => id !== userPublic.uid)
            : '';
        return (
          (otherUid && g.authorId === otherUid) ||
          g.authorName.toLowerCase() === selectedChat.peerTitle.toLowerCase()
        );
      })
    : undefined;

  const handleStartCallFromSelectedChat = (callType: CallType) => {
    if (!selectedChat || selectedChat.type !== 'direct') return;
    const otherUid = selectedChat.participantIds.find((id) => id !== userPublic.uid);
    if (!otherUid || otherUid === userPublic.uid) return;
    const peer: UserPublic = contactsMap[otherUid] || {
      uid: otherUid,
      displayName: selectedChat.peerTitle,
      handle: 'friend',
      photoURL: selectedChat.peerAvatar,
      bio: '',
      isDiscoverable: true,
      isOnline: false,
      lastSeenAt: selectedChat.updatedAt,
      createdAt: selectedChat.createdAt,
      updatedAt: selectedChat.createdAt,
    };
    handleStartCall(peer, callType, selectedChat.id);
  };

  return (
    <div
      className={`h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row ${shade.appCanvas}`}
    >
      {/* Desktop Left Navigation Rail */}
      <nav
        aria-label="Primary navigation"
        className={`relative hidden lg:flex w-[78px] shrink-0 flex-col items-center justify-between py-5 border-r backdrop-blur-md ${shade.railBg}`}
      >
        <div className="flex flex-col items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            aria-label="ChitChat Go Home"
            className="cursor-pointer transition-transform hover:scale-105"
          >
            <BrandLogo compact />
          </button>

          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('chats')}
              title="Chats"
              aria-label="Messages"
              className={`relative w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                activeTab === 'chats'
                  ? `bg-gradient-to-br ${shade.primaryGradient} text-white shadow-md ${shade.primaryShadow}`
                  : `text-slate-600 dark:text-slate-300 ${shade.hoverRowBg}`
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              {unreadThreadsCount > 0 && activeTab !== 'chats' && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-white dark:border-slate-900" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('calls')}
              title="Online Calls"
              aria-label="Online Calls"
              className={`relative w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                activeTab === 'calls'
                  ? `bg-gradient-to-br ${shade.primaryGradient} text-white shadow-md ${shade.primaryShadow}`
                  : `text-slate-600 dark:text-slate-300 ${shade.hoverRowBg}`
              }`}
            >
              <Phone className="w-5 h-5" />
              {(incomingRingingCall || (missedCallsCount > 0 && activeTab !== 'calls')) && (
                <span
                  className={`absolute top-2 right-2 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
                    incomingRingingCall ? 'bg-emerald-500 animate-ping' : 'bg-rose-500'
                  }`}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stories')}
              title="24h Stories"
              aria-label="24h Stories"
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                activeTab === 'stories'
                  ? `bg-gradient-to-br ${shade.primaryGradient} text-white shadow-md ${shade.primaryShadow}`
                  : `text-slate-600 dark:text-slate-300 ${shade.hoverRowBg}`
              }`}
            >
              <Clock className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setSnapModal({ open: true, mode: 'snap', chatId: selectedChatId })}
              title="Camera Snap"
              aria-label="Open Camera Snap"
              className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:bg-amber-500/25 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Camera className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('contacts')}
              title="Find Friends"
              aria-label="Contacts"
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                activeTab === 'contacts'
                  ? `bg-gradient-to-br ${shade.primaryGradient} text-white shadow-md ${shade.primaryShadow}`
                  : `text-slate-600 dark:text-slate-300 ${shade.hoverRowBg}`
              }`}
            >
              <Users className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowShadeMenu((v) => !v)}
              title="Color Shades"
              aria-label="Choose Color Shade"
              className={`w-11 h-11 rounded-2xl text-slate-600 dark:text-slate-300 ${shade.hoverRowBg} flex items-center justify-center transition-colors cursor-pointer`}
            >
              <Palette className="w-5 h-5" />
            </button>

            {showShadeMenu && (
              <div
                className={`absolute bottom-0 left-14 z-50 w-52 p-3 rounded-2xl border shadow-xl space-y-2 ${shade.cardBg}`}
              >
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 px-1">
                  Color Shades
                </p>
                {COLOR_SHADE_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectShade(item.id);
                      setShowShadeMenu(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      shadeId === item.id
                        ? `${shade.selectedRowBg} text-slate-900 dark:text-white`
                        : `${shade.hoverRowBg} text-slate-700 dark:text-slate-200`
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-gradient-to-br ${item.swatch} shrink-0 shadow-xs`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light shade' : 'Switch to rich night shade'}
            className={`w-11 h-11 rounded-2xl text-slate-600 dark:text-slate-300 ${shade.hoverRowBg} flex items-center justify-center transition-colors cursor-pointer`}
          >
            {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <Avatar
            src={userPublic.photoURL}
            name={userPublic.displayName}
            size="md"
            isOnline
            onClick={() => setShowSettings(true)}
          />
        </div>
      </nav>

      {/* Main Content Region */}
      <div className="flex-1 flex min-h-0 overflow-hidden pb-16 lg:pb-0">
        {activeTab === 'chats' && (
          <>
            {/* Chat List Sidebar (always shown on desktop; hidden on mobile when a thread is open) */}
            <div
              className={`w-full lg:w-[370px] xl:w-[400px] shrink-0 h-full ${
                selectedChat ? 'hidden lg:block' : 'block'
              }`}
            >
              <ChatSidebar
                currentUser={userPublic}
                chats={chats}
                contactsMap={contactsMap}
                selectedChatId={selectedChatId}
                searchQuery={searchQuery}
                filter={chatFilter}
                storyGroups={storyGroups}
                viewedStoryIds={viewedStoryIds}
                canSeedStarter={!userPrivate?.seededStarter}
                seedingStarter={seedingStarter}
                shade={shade}
                onSelectChat={(id) => setSelectedChatId(id)}
                onSearchChange={setSearchQuery}
                onFilterChange={setChatFilter}
                onOpenCameraSnap={() =>
                  setSnapModal({ open: true, mode: 'snap', chatId: selectedChatId })
                }
                onOpenAddStory={() => setSnapModal({ open: true, mode: 'story' })}
                onOpenStoryGroup={handleOpenStoryGroup}
                onOpenContacts={() => setActiveTab('contacts')}
                onSeedStarter={handleSeedStarter}
              />
            </div>

            {/* Active Chat Thread Workspace */}
            <main
              className={`flex-1 h-full min-w-0 ${
                selectedChat ? 'block' : 'hidden lg:flex lg:items-center lg:justify-center'
              }`}
            >
              {selectedChat ? (
                <ChatThreadView
                  currentUser={userPublic}
                  chat={selectedChat}
                  peerProfile={peerProfileForSelected}
                  messages={messages}
                  quickReplies={userPrivate?.quickReplies || DEFAULT_QUICK_REPLIES}
                  activeStoryGroup={activeStoryForSelected}
                  shade={shade}
                  onBackMobile={() => setSelectedChatId(null)}
                  onOpenSnapComposer={(chatId) =>
                    setSnapModal({ open: true, mode: 'snap', chatId })
                  }
                  onOpenStoryGroup={handleOpenStoryGroup}
                  onEditQuickReplies={() => setShowSettings(true)}
                  onStartCall={handleStartCallFromSelectedChat}
                />
              ) : (
                <div className="max-w-md px-6 text-center space-y-4">
                  <div
                    className={`w-16 h-16 rounded-3xl bg-gradient-to-br ${shade.primaryGradient} text-white flex items-center justify-center mx-auto shadow-lg ${shade.primaryShadow}`}
                  >
                    <MessageCircle className="w-8 h-8" />
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                    Pick a chat to start
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tap a conversation on the left, launch a live voice or video call, or search friends by User ID or Gmail on ChitChat Go.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('contacts')}
                      className={`min-h-[44px] px-5 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 text-white text-xs font-semibold shadow-sm ${shade.primaryShadow} transition-all cursor-pointer`}
                    >
                      New Chat
                    </button>
                    {!userPrivate?.seededStarter && (
                      <button
                        type="button"
                        onClick={handleSeedStarter}
                        disabled={seedingStarter}
                        className={`min-h-[44px] px-4 rounded-2xl border ${shade.cardBg} text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer`}
                      >
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        <span>{seedingStarter ? 'Loading...' : 'Load Sample Vibes'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </main>
          </>
        )}

        {activeTab === 'calls' && (
          <main className="flex-1 h-full min-w-0">
            <CallsView
              currentUser={userPublic}
              calls={calls}
              contacts={contacts}
              contactsMap={contactsMap}
              shade={shade}
              onStartCall={(peer, callType) => handleStartCall(peer, callType)}
              onOpenContacts={() => setActiveTab('contacts')}
            />
          </main>
        )}

        {activeTab === 'stories' && (
          <main className="flex-1 h-full min-w-0">
            <StoriesDiscoverView
              currentUser={userPublic}
              storyGroups={storyGroups}
              shade={shade}
              onAddStory={() => setSnapModal({ open: true, mode: 'story' })}
              onOpenStoryGroup={handleOpenStoryGroup}
            />
          </main>
        )}

        {activeTab === 'contacts' && (
          <main className="flex-1 h-full min-w-0">
            <ContactsView
              currentUser={userPublic}
              contacts={contacts}
              shade={shade}
              onStartChat={handleStartChatWithContact}
              onStartCall={(peer, callType) => handleStartCall(peer, callType)}
            />
          </main>
        )}
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 backdrop-blur-md border-t grid grid-cols-6 items-center px-1 ${shade.railBg}`}
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab('chats');
            setSelectedChatId(null);
          }}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeTab === 'chats'
              ? `${shade.accentText} font-semibold`
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <MessageCircle className="w-5 h-5" />
          <span className="text-[10px] font-medium">Chats</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('calls')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeTab === 'calls'
              ? `${shade.accentText} font-semibold`
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Phone className="w-5 h-5" />
          <span className="text-[10px] font-medium">Calls</span>
          {missedCallsCount > 0 && activeTab !== 'calls' && (
            <span className="absolute top-2 right-3 w-2 h-2 rounded-full bg-rose-500" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setSnapModal({ open: true, mode: 'snap', chatId: selectedChatId })}
          aria-label="Capture Snap"
          className="min-h-[44px] flex flex-col items-center justify-center text-amber-500 dark:text-amber-400 cursor-pointer"
        >
          <Camera className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Snap</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stories')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeTab === 'stories'
              ? `${shade.accentText} font-semibold`
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Clock className="w-5 h-5" />
          <span className="text-[10px] font-medium">Stories</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('contacts')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeTab === 'contacts'
              ? `${shade.accentText} font-semibold`
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px] font-medium">People</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSettings(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Avatar src={userPublic.photoURL} name={userPublic.displayName} size="xs" />
          <span className="text-[10px] font-medium">You</span>
        </button>
      </nav>

      {/* Modals & Active Call Overlay */}
      {callModalRequest && (
        <CallOverlayModal
          currentUser={userPublic}
          request={callModalRequest}
          shade={shade}
          onClose={() => {
            if (callModalRequest.mode === 'incoming') {
              setDismissedCallIds((prev) => {
                const next = new Set(prev);
                next.add(callModalRequest.call.id);
                return next;
              });
            }
            setActiveCall(null);
          }}
          onLogCallInChat={
            callModalRequest.mode === 'outgoing' ? handleLogCallInChat : undefined
          }
        />
      )}

      {isFirstTimeSetup && (
        <FirstTimeIdModal
          userPublic={userPublic}
          email={user.email || ''}
          onSave={updateProfileInfo}
          onSkip={dismissFirstTimeSetup}
        />
      )}

      {snapModal.open && (
        <SnapComposerModal
          currentUser={userPublic}
          chats={chats}
          initialMode={snapModal.mode}
          initialTargetChatId={snapModal.chatId}
          onClose={() => setSnapModal((prev) => ({ ...prev, open: false }))}
          onCreated={(mode, chatId) => {
            if (mode === 'snap' && chatId) {
              setActiveTab('chats');
              setSelectedChatId(chatId);
            } else if (mode === 'story') {
              setActiveTab('stories');
            }
          }}
        />
      )}

      {activeStoryGroup && (
        <StoryViewerModal
          group={activeStoryGroup}
          currentUser={userPublic}
          onClose={() => setActiveStoryGroup(null)}
          onReplyToStory={handleReplyToStory}
        />
      )}

      {showSettings && (
        <ProfileSettingsModal
          userPublic={userPublic}
          userPrivate={userPrivate}
          shadeId={shadeId}
          onSelectShade={onSelectShade}
          onSaveProfile={updateProfileInfo}
          onSaveQuickReplies={updateQuickReplies}
          onSignOut={signOutUser}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ccg_theme_v3');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return false;
    } catch {
      return false;
    }
  });

  const [shadeId, setShadeId] = useState<ColorShadeId>(() => {
    try {
      const saved = localStorage.getItem('ccg_shade_v1') as ColorShadeId | null;
      return saved && saved in COLOR_SHADE_THEMES ? saved : 'ocean';
    } catch {
      return 'ocean';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('ccg_theme_v3', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('ccg_shade_v1', shadeId);
    } catch {
      // ignore
    }
  }, [shadeId]);

  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <ChitChatWorkspace
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          shadeId={shadeId}
          onSelectShade={setShadeId}
        />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
