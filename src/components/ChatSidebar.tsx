import { Camera, Check, CheckCheck, Flame, Mic, PhoneCall, Pin, Plus, Search, Sparkles } from 'lucide-react';
import { ColorShadeTheme } from '../lib/colorShades';
import { ChatThread, UserPublic } from '../types/chat';
import { Avatar } from './Avatar';
import { StoriesStrip, StoryGroup } from './StoriesStrip';

export type ChatFilter = 'all' | 'unread' | 'snaps' | 'pinned';

interface ChatSidebarProps {
  currentUser: UserPublic;
  chats: ChatThread[];
  contactsMap: Record<string, UserPublic>;
  selectedChatId: string | null;
  searchQuery: string;
  filter: ChatFilter;
  storyGroups: StoryGroup[];
  viewedStoryIds: Set<string>;
  canSeedStarter: boolean;
  seedingStarter: boolean;
  shade: ColorShadeTheme;
  onSelectChat: (chatId: string) => void;
  onSearchChange: (q: string) => void;
  onFilterChange: (f: ChatFilter) => void;
  onOpenCameraSnap: () => void;
  onOpenAddStory: () => void;
  onOpenStoryGroup: (group: StoryGroup) => void;
  onOpenContacts: () => void;
  onSeedStarter: () => void;
}

function formatShortTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts?.toDate) return '';
  const date = ts.toDate();
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 60_000) return 'now';
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m`;
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function ChatSidebar({
  currentUser,
  chats,
  contactsMap,
  selectedChatId,
  searchQuery,
  filter,
  storyGroups,
  viewedStoryIds,
  canSeedStarter,
  seedingStarter,
  shade,
  onSelectChat,
  onSearchChange,
  onFilterChange,
  onOpenCameraSnap,
  onOpenAddStory,
  onOpenStoryGroup,
  onOpenContacts,
  onSeedStarter,
}: ChatSidebarProps) {
  const resolvePeerInfo = (chat: ChatThread) => {
    const otherUid =
      chat.type === 'direct'
        ? chat.participantIds.find((id) => id !== currentUser.uid) || currentUser.uid
        : '';
    const peerProfile = otherUid ? contactsMap[otherUid] : undefined;
    const isSelf = chat.type === 'direct' && chat.participantIds.length === 1;
    return {
      title: isSelf ? 'Saved Notes' : peerProfile?.displayName || chat.peerTitle,
      avatar: peerProfile?.photoURL || chat.peerAvatar,
      isOnline: Boolean(peerProfile?.isOnline && !isSelf),
      activeStoryGroup: storyGroups.find(
        (g) =>
          (otherUid && g.authorId === otherUid) ||
          g.authorName.toLowerCase() === (peerProfile?.displayName || chat.peerTitle).toLowerCase()
      ),
    };
  };

  const filteredChats = chats.filter((chat) => {
    const { title } = resolvePeerInfo(chat);
    const matchesSearch =
      !searchQuery.trim() ||
      title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      chat.lastMessageText.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    const isUnread = !chat.lastMessageRead && chat.lastMessageSenderId !== currentUser.uid;
    if (filter === 'unread') return isUnread;
    if (filter === 'snaps') return chat.lastMessageKind === 'snap';
    if (filter === 'pinned') return chat.pinnedBy?.includes(currentUser.uid);
    return true;
  });

  const filters: { id: ChatFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: 'Unread' },
    { id: 'snaps', label: 'Snaps' },
    { id: 'pinned', label: 'Pinned' },
  ];

  return (
    <aside className={`flex flex-col h-full border-r ${shade.sidebarBg}`}>
      {/* Top Sidebar Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            ChitChat{' '}
            <span className={`bg-gradient-to-r ${shade.primaryGradient} bg-clip-text text-transparent`}>
              Go
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-300">
            {currentUser.veloId || `@${currentUser.handle}`} · @{currentUser.handle}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenCameraSnap}
            title="Capture Snap"
            aria-label="Capture Snap"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 transition-colors cursor-pointer"
          >
            <Camera className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenContacts}
            title="New Chat"
            aria-label="Start new chat"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 text-white shadow-sm ${shade.primaryShadow} transition-all cursor-pointer`}
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Stories Horizontal Rail */}
      <StoriesStrip
        currentUser={currentUser}
        storyGroups={storyGroups}
        viewedStoryIds={viewedStoryIds}
        shade={shade}
        onAddStory={onOpenAddStory}
        onOpenGroup={onOpenStoryGroup}
      />

      {/* Search & Segmented Filter Tabs */}
      <div className="px-4 py-3 space-y-2.5 border-b border-slate-200/60 dark:border-white/10">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search friends or chats..."
            className={`w-full min-h-[42px] pl-10 pr-3.5 rounded-2xl border text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none ${shade.inputBg}`}
          />
        </div>

        <div className={`grid grid-cols-4 gap-1 p-1 rounded-2xl ${shade.segmentedBg}`}>
          {filters.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`min-h-[34px] px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? `bg-white dark:bg-white/15 ${shade.accentText} shadow-xs`
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Threads List */}
      <div className="flex-1 overflow-y-auto velo-scrollbar divide-y divide-slate-200/50 dark:divide-white/10">
        {filteredChats.length === 0 ? (
          <div className="p-6 text-center space-y-4">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {chats.length === 0 ? 'Your chat space is ready' : 'No matching conversations'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed">
              Find friends by User ID or Gmail in People, or load sample chats and 24h stories to try everything out.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenContacts}
                className={`w-full min-h-[44px] px-4 py-2 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer`}
              >
                Find Friends
              </button>
              {canSeedStarter && (
                <button
                  type="button"
                  onClick={onSeedStarter}
                  disabled={seedingStarter}
                  className={`w-full min-h-[44px] px-4 py-2 rounded-2xl border text-slate-700 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${shade.cardBg} hover:brightness-95`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>{seedingStarter ? 'Loading vibes...' : 'Load Sample Chats & Stories'}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          filteredChats.map((chat) => {
            const { title, avatar, isOnline, activeStoryGroup } = resolvePeerInfo(chat);
            const isSelected = chat.id === selectedChatId;
            const isPinned = chat.pinnedBy?.includes(currentUser.uid);
            const isMine = chat.lastMessageSenderId === currentUser.uid;
            const isUnread = !chat.lastMessageRead && !isMine;
            const isSnapPreview = chat.lastMessageKind === 'snap';

            return (
              <div
                key={chat.id}
                onClick={() => onSelectChat(chat.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectChat(chat.id);
                  }
                }}
                className={`w-full px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                  isSelected ? shade.selectedRowBg : shade.hoverRowBg
                }`}
              >
                <Avatar
                  src={avatar}
                  name={title}
                  size="md"
                  isOnline={isOnline}
                  hasActiveStory={Boolean(activeStoryGroup)}
                  storyViewed={activeStoryGroup ? !activeStoryGroup.hasUnviewed : false}
                  onClick={
                    activeStoryGroup
                      ? () => {
                          onOpenStoryGroup(activeStoryGroup);
                        }
                      : undefined
                  }
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {title}
                      </span>
                      {chat.streakCount > 1 && (
                        <span
                          title={`${chat.streakCount} message streak`}
                          className="inline-flex items-center gap-0.5 text-[11px] font-mono tabular-nums text-amber-600 dark:text-amber-400 shrink-0"
                        >
                          <Flame className="w-3 h-3" />
                          {chat.streakCount}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                      {formatShortTime(chat.lastMessageAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1">
                    <div className="flex items-center gap-1.5 min-w-0 text-xs text-slate-500 dark:text-slate-400">
                      {isMine && chat.lastMessageKind !== 'snap' && (
                        chat.lastMessageRead ? (
                          <CheckCheck className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )
                      )}
                      {isSnapPreview && (
                        <span className="w-2.5 h-2.5 rounded-[3px] bg-gradient-to-tr from-amber-400 to-orange-500 shrink-0" aria-hidden="true" />
                      )}
                      {chat.lastMessageKind === 'voice' && (
                        <Mic className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      )}
                      {chat.lastMessageKind === 'call' && (
                        <PhoneCall className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                      <span
                        className={`truncate ${
                          isUnread
                            ? 'font-bold text-slate-900 dark:text-white'
                            : isSnapPreview
                            ? 'font-semibold text-amber-600 dark:text-amber-400'
                            : ''
                        }`}
                      >
                        {chat.lastMessageText}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isPinned && <Pin className="w-3 h-3 text-blue-400" />}
                      {isUnread && (
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500" aria-label="Unread messages" />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
