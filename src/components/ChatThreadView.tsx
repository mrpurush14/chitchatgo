import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCheck,
  Clock,
  Flame,
  Image as ImageIcon,
  Info,
  Mic,
  Palette,
  Pause,
  Phone,
  PhoneCall,
  Pin,
  Play,
  Reply,
  Send,
  Settings2,
  Smile,
  Square,
  Video,
  X,
} from 'lucide-react';
import { ColorShadeTheme } from '../lib/colorShades';
import { compressImageFileToDataUrl } from '../lib/firebase';
import {
  markChatAsRead,
  markEphemeralSnapOpened,
  sendChatMessage,
  toggleMessageReaction,
  togglePinChat,
} from '../services/messagingService';
import { CallType, ChatMessage, ChatThread, UserPublic, VALIDATION_LIMITS } from '../types/chat';
import { Avatar } from './Avatar';
import { StoryGroup } from './StoriesStrip';

interface ChatThreadViewProps {
  currentUser: UserPublic;
  chat: ChatThread;
  peerProfile?: UserPublic;
  messages: ChatMessage[];
  quickReplies: string[];
  activeStoryGroup?: StoryGroup;
  shade: ColorShadeTheme;
  onBackMobile: () => void;
  onOpenSnapComposer: (chatId: string) => void;
  onOpenStoryGroup: (group: StoryGroup) => void;
  onEditQuickReplies: () => void;
  onStartCall: (callType: CallType) => void;
}

const REACTION_CHOICES = ['💖', '😂', '🔥', '🫶', '😮'];
const EMOJI_SHORTCUTS = ['✨', '💖', '🫶', '🔥', '😂', '☕️', '🎉', '🦋', '🚀', '🥳'];

const CHAT_MOODS = [
  {
    id: 'sky_breeze',
    label: 'Sky Shade',
    bgClass:
      'bg-gradient-to-br from-[#EAF4FF] via-[#F2F0FF] to-[#E6FAF5] dark:from-[#17233C] dark:via-[#1E2244] dark:to-[#132E36]',
    swatch: 'from-sky-400 to-teal-400',
  },
  {
    id: 'lavender_glow',
    label: 'Lavender Shade',
    bgClass:
      'bg-gradient-to-br from-[#F3EBFF] via-[#FDEFF8] to-[#EEF2FF] dark:from-[#23193E] dark:via-[#2D1A38] dark:to-[#1C1E3F]',
    swatch: 'from-violet-500 to-pink-500',
  },
  {
    id: 'emerald_mist',
    label: 'Mint Shade',
    bgClass:
      'bg-gradient-to-br from-[#E9FCF3] via-[#ECFAFC] to-[#EFF7FF] dark:from-[#122D27] dark:via-[#132A32] dark:to-[#152338]',
    swatch: 'from-emerald-400 to-cyan-500',
  },
  {
    id: 'sunset_peach',
    label: 'Sunset Shade',
    bgClass:
      'bg-gradient-to-br from-[#FFF4EB] via-[#FFF0F5] to-[#FFF9E8] dark:from-[#331E18] dark:via-[#341A27] dark:to-[#2D2418]',
    swatch: 'from-amber-400 to-rose-500',
  },
] as const;

function formatMsgTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts?.toDate) return 'now';
  return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatThreadView({
  currentUser,
  chat,
  peerProfile,
  messages,
  quickReplies,
  activeStoryGroup,
  shade,
  onBackMobile,
  onOpenSnapComposer,
  onOpenStoryGroup,
  onEditQuickReplies,
  onStartCall,
}: ChatThreadViewProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [showMoodBar, setShowMoodBar] = useState(false);
  const [callHint, setCallHint] = useState<string | null>(null);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
  const [moodId, setMoodId] = useState<string>(() => {
    try {
      return localStorage.getItem('ccg_chat_mood_v3') || 'sky_breeze';
    } catch {
      return 'sky_breeze';
    }
  });

  // Voice recording state
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceSec, setVoiceSec] = useState(0);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceProgress, setVoiceProgress] = useState(0);

  // Ephemeral snap viewer state
  const [viewingSnap, setViewingSnap] = useState<ChatMessage | null>(null);
  const [snapCountdown, setSnapCountdown] = useState(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isSelf = chat.type === 'direct' && chat.participantIds.length === 1;
  const canLiveCall = chat.type === 'direct' && !isSelf;
  const peerTitle = isSelf ? 'Saved Notes' : peerProfile?.displayName || chat.peerTitle;
  const peerAvatar = peerProfile?.photoURL || chat.peerAvatar;
  const isPinned = chat.pinnedBy?.includes(currentUser.uid);
  const activeMood = CHAT_MOODS.find((m) => m.id === moodId) || CHAT_MOODS[0];

  const handleSelectMood = (nextId: string) => {
    setMoodId(nextId);
    try {
      localStorage.setItem('ccg_chat_mood_v3', nextId);
    } catch {
      // ignore
    }
  };

  const handleTriggerCall = (callType: CallType) => {
    if (!canLiveCall) {
      setCallHint(
        isSelf
          ? 'Saved Notes is your private notepad — open a friend chat from People to place a live call.'
          : 'Sample showcase threads are preview-only — sign in with a friend’s Google account or search them in People to call live.'
      );
      window.setTimeout(() => setCallHint(null), 4500);
      return;
    }
    setCallHint(null);
    onStartCall(callType);
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, chat.id]);

  useEffect(() => {
    const unreadIds = messages
      .filter((m) => m.senderId !== currentUser.uid && !m.readByPeer)
      .map((m) => m.id);
    if (unreadIds.length > 0 || (!chat.lastMessageRead && chat.lastMessageSenderId !== currentUser.uid)) {
      markChatAsRead(chat, currentUser.uid, unreadIds).catch(() => {});
    }
  }, [chat, messages, currentUser.uid]);

  useEffect(() => {
    if (!recordingVoice) return;
    const timer = window.setInterval(() => {
      setVoiceSec((prev) => (prev >= 60 ? 60 : prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recordingVoice]);

  useEffect(() => {
    if (!playingVoiceId) {
      setVoiceProgress(0);
      return;
    }
    const msg = messages.find((m) => m.id === playingVoiceId);
    const total = Math.max(1, msg?.voiceDurationSec || 5);
    const timer = window.setInterval(() => {
      setVoiceProgress((prev) => {
        if (prev + 0.25 >= total) {
          setPlayingVoiceId(null);
          return 0;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [playingVoiceId, messages]);

  useEffect(() => {
    if (!viewingSnap) return;
    if (snapCountdown <= 0) {
      const idToClose = viewingSnap.id;
      setViewingSnap(null);
      markEphemeralSnapOpened(chat.id, idToClose).catch(() => {});
      return;
    }
    const timer = window.setTimeout(() => {
      setSnapCountdown((c) => c - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [viewingSnap, snapCountdown, chat.id]);

  const handleSendText = async (e?: FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const content = (overrideText ?? text).trim();
    if (!content || sending) return;

    setSending(true);
    try {
      await sendChatMessage({
        chat,
        sender: currentUser,
        kind: 'text',
        text: content,
        replyTo: replyTarget
          ? {
              id: replyTarget.id,
              text: replyTarget.text || (replyTarget.kind === 'snap' ? 'Snap' : 'Media'),
              senderName: replyTarget.senderName,
            }
          : null,
      });
      if (!overrideText) setText('');
      setReplyTarget(null);
      setShowEmojiPicker(false);
    } finally {
      setSending(false);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || sending) return;

    setSending(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      await sendChatMessage({
        chat,
        sender: currentUser,
        kind: 'image',
        text: text.trim(),
        mediaUrl: dataUrl,
        replyTo: replyTarget
          ? {
              id: replyTarget.id,
              text: replyTarget.text || 'Media',
              senderName: replyTarget.senderName,
            }
          : null,
      });
      setText('');
      setReplyTarget(null);
    } finally {
      setSending(false);
    }
  };

  const handleToggleVoiceRecord = async () => {
    if (!recordingVoice) {
      setVoiceSec(1);
      setRecordingVoice(true);
      return;
    }
    setRecordingVoice(false);
    const duration = Math.max(1, voiceSec);
    setVoiceSec(0);
    setSending(true);
    try {
      await sendChatMessage({
        chat,
        sender: currentUser,
        kind: 'voice',
        text: `Voice note (${duration}s)`,
        voiceDurationSec: duration,
      });
    } finally {
      setSending(false);
    }
  };

  const handleOpenSnap = (msg: ChatMessage) => {
    if (msg.snapState !== 'unopened') return;
    setViewingSnap(msg);
    setSnapCountdown(msg.snapDurationSec || 5);
  };

  const handleCloseSnapEarly = () => {
    if (!viewingSnap) return;
    const idToClose = viewingSnap.id;
    setViewingSnap(null);
    setSnapCountdown(0);
    markEphemeralSnapOpened(chat.id, idToClose).catch(() => {});
  };

  return (
    <div className={`flex h-full relative transition-colors ${activeMood.bgClass}`}>
      {/* Main Chat Pane */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Chat Top Header */}
        <header className={`px-4 py-3 border-b flex items-center justify-between gap-3 shrink-0 ${shade.cardBg}`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Back to messages"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-2xl text-slate-700 dark:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <Avatar
              src={peerAvatar}
              name={peerTitle}
              size="md"
              isOnline={Boolean(peerProfile?.isOnline && !isSelf)}
              hasActiveStory={Boolean(activeStoryGroup)}
              storyViewed={activeStoryGroup ? !activeStoryGroup.hasUnviewed : false}
              onClick={activeStoryGroup ? () => onOpenStoryGroup(activeStoryGroup) : undefined}
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                  {peerTitle}
                </h2>
                {chat.streakCount > 1 && (
                  <span className="inline-flex items-center gap-0.5 text-xs font-mono tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                    <Flame className="w-3.5 h-3.5" />
                    {chat.streakCount}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                {isSelf
                  ? 'Personal quick notes & drafts'
                  : peerProfile
                  ? `${peerProfile.veloId || `@${peerProfile.handle}`} · ${peerProfile.isOnline ? 'Active now' : 'Synced'}`
                  : 'Sample showcase thread'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleTriggerCall('audio')}
              aria-label="Start online voice call"
              title="Voice Call"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl transition-colors cursor-pointer ${
                canLiveCall
                  ? 'bg-emerald-500/15 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-300'
                  : 'text-slate-400 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleTriggerCall('video')}
              aria-label="Start online video call"
              title="Video Call"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl transition-all cursor-pointer ${
                canLiveCall
                  ? `bg-gradient-to-r ${shade.primaryGradient} text-white hover:brightness-110 shadow-xs`
                  : 'text-slate-400 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Video className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenSnapComposer(chat.id)}
              className="min-h-[40px] px-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              <span className="hidden md:inline">Snap</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMoodBar((v) => !v)}
              aria-label="Chat shade mood"
              title="Chat Shade"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl transition-colors cursor-pointer ${
                showMoodBar
                  ? `bg-gradient-to-r ${shade.primaryGradient} text-white`
                  : 'text-slate-500 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Palette className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => togglePinChat(chat, currentUser.uid)}
              aria-label={isPinned ? 'Unpin conversation' : 'Pin conversation'}
              title={isPinned ? 'Unpin' : 'Pin'}
              className={`hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl transition-colors cursor-pointer ${
                isPinned
                  ? shade.accentText
                  : 'text-slate-500 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowInfoDrawer((v) => !v)}
              aria-label="Conversation info"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl transition-colors cursor-pointer ${
                showInfoDrawer
                  ? 'bg-black/5 dark:bg-white/15 text-slate-900 dark:text-white'
                  : 'text-slate-500 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </header>

        {callHint && (
          <div className="px-4 py-2 bg-amber-500/15 border-b border-amber-400/40 text-xs font-medium text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span>{callHint}</span>
            <button
              type="button"
              onClick={() => setCallHint(null)}
              className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Optional Chat Shade Selector Strip */}
        {showMoodBar && (
          <div className={`px-4 py-2.5 border-b flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 ${shade.cardBg}`}>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300 shrink-0">
              Chat Shade:
            </span>
            {CHAT_MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMood(m.id)}
                className={`min-h-[32px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  moodId === m.id
                    ? `bg-gradient-to-r ${shade.primaryGradient} text-white shadow-xs`
                    : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/20'
                }`}
              >
                <span className={`w-3 h-3 rounded-full bg-gradient-to-br ${m.swatch}`} />
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Message Timeline */}
        <div className="flex-1 overflow-y-auto velo-scrollbar px-4 sm:px-6 py-5 space-y-3.5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Say hey to {peerTitle}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Tap a quick reply below, drop a voice note, or send a disappearing Snap.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isShowcasePeerMsg =
                chat.type === 'showcase' && msg.senderName !== currentUser.displayName;
              const isMine = msg.senderId === currentUser.uid && !isShowcasePeerMsg;

              return (
                <div
                  key={msg.id}
                  className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`flex items-end gap-2 max-w-[84%] sm:max-w-[70%] ${
                      isMine ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <div
                      className={`relative rounded-3xl px-4 py-2.5 ${
                        isMine
                          ? `bg-gradient-to-br ${shade.primaryGradient} text-white rounded-br-md shadow-sm ${shade.primaryShadow}`
                          : `${shade.cardBg} text-slate-900 dark:text-slate-100 border rounded-bl-md shadow-2xs`
                      }`}
                    >
                      {msg.replyToText && (
                        <div
                          className={`mb-2 px-3 py-1.5 rounded-2xl text-xs border ${
                            isMine
                              ? 'bg-white/15 border-white/25 text-white'
                              : `${shade.subtleCardBg} text-slate-700 dark:text-slate-200`
                          }`}
                        >
                          <p className="font-bold text-[11px]">{msg.replyToSender}</p>
                          <p className="truncate opacity-90">{msg.replyToText}</p>
                        </div>
                      )}

                      {msg.kind === 'story_reply' && (
                        <p
                          className={`text-[11px] font-semibold mb-1 ${
                            isMine ? 'text-white/85' : shade.accentText
                          }`}
                        >
                          Replied to 24h story
                        </p>
                      )}

                      {msg.kind === 'call' ? (
                        <div className="flex items-center gap-2.5 py-0.5">
                          <span
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isMine ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            }`}
                          >
                            <PhoneCall className="w-4 h-4" />
                          </span>
                          <span className="text-sm font-semibold">{msg.text || 'Online call'}</span>
                        </div>
                      ) : msg.kind === 'snap' ? (
                        msg.snapState === 'unopened' ? (
                          <button
                            type="button"
                            onClick={() => handleOpenSnap(msg)}
                            className={`flex items-center gap-3 py-1 text-left cursor-pointer ${
                              isMine ? 'text-white' : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            <span className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <Camera className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="text-sm font-bold">Tap to view Snap</p>
                              <p
                                className={`text-[11px] font-mono tabular-nums ${
                                  isMine ? 'text-white/85' : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                View once · {msg.snapDurationSec}s timer
                              </p>
                            </div>
                          </button>
                        ) : (
                          <div className="flex items-center gap-2.5 py-0.5 opacity-80">
                            <span className="w-3.5 h-3.5 rounded-[4px] border-2 border-current shrink-0" />
                            <span className="text-xs font-semibold">
                              Snap opened · Vanished
                            </span>
                          </div>
                        )
                      ) : msg.kind === 'voice' ? (
                        <div className="flex items-center gap-3 min-w-[190px] py-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPlayingVoiceId((id) => (id === msg.id ? null : msg.id))
                            }
                            aria-label={playingVoiceId === msg.id ? 'Pause voice note' : 'Play voice note'}
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                              isMine
                                ? 'bg-white/25 hover:bg-white/35 text-white'
                                : `bg-gradient-to-r ${shade.primaryGradient} text-white`
                            }`}
                          >
                            {playingVoiceId === msg.id ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4 ml-0.5" />
                            )}
                          </button>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-[3px] h-5">
                              {[10, 18, 12, 20, 15, 8, 17, 13, 19, 11, 14, 9].map((h, idx) => {
                                const ratio =
                                  playingVoiceId === msg.id
                                    ? voiceProgress / Math.max(1, msg.voiceDurationSec || 5)
                                    : 0;
                                const activeBar = idx / 12 < ratio;
                                return (
                                  <span
                                    key={idx}
                                    style={{ height: `${h}px` }}
                                    className={`w-[3px] rounded-full transition-colors ${
                                      activeBar
                                        ? isMine
                                          ? 'bg-white'
                                          : 'bg-blue-500'
                                        : isMine
                                        ? 'bg-white/40'
                                        : 'bg-slate-300 dark:bg-slate-600'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                            <p
                              className={`text-[11px] font-mono tabular-nums ${
                                isMine ? 'text-white/85' : 'text-slate-500 dark:text-slate-300'
                              }`}
                            >
                              {msg.voiceDurationSec || 5}s voice note
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          {msg.mediaUrl && (
                            <div className="mb-2 rounded-2xl overflow-hidden bg-black/20 max-w-[260px]">
                              <img
                                src={msg.mediaUrl}
                                alt={msg.text || 'Shared photo'}
                                referrerPolicy="no-referrer"
                                className="w-full max-h-64 object-cover"
                              />
                            </div>
                          )}
                          {msg.text && (
                            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                          )}
                        </>
                      )}

                      <div
                        className={`flex items-center justify-end gap-1 mt-1 text-[10px] font-mono tabular-nums ${
                          isMine ? 'text-white/85' : 'text-slate-400 dark:text-slate-400'
                        }`}
                      >
                        <span>{formatMsgTime(msg.createdAt)}</span>
                        {isMine &&
                          (msg.readByPeer ? (
                            <CheckCheck className="w-3.5 h-3.5 text-teal-300" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-blue-100/80" />
                          ))}
                      </div>

                      {msg.reaction && (
                        <button
                          type="button"
                          onClick={() => toggleMessageReaction(chat.id, msg.id, '')}
                          title="Remove reaction"
                          className={`absolute -bottom-2.5 ${
                            isMine ? 'left-2' : 'right-2'
                          } w-6 h-6 rounded-full bg-white dark:bg-[#21293B] border border-slate-200 dark:border-[#2F3A52] shadow-xs flex items-center justify-center text-xs cursor-pointer`}
                        >
                          {msg.reaction}
                        </button>
                      )}
                    </div>

                    <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setReplyTarget(msg)}
                        aria-label="Reply to message"
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-[#1B2231] cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveReactionMsgId((id) => (id === msg.id ? null : msg.id))
                          }
                          aria-label="React to message"
                          className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-[#1B2231] cursor-pointer"
                        >
                          <Smile className="w-3.5 h-3.5" />
                        </button>
                        {activeReactionMsgId === msg.id && (
                          <div
                            className={`absolute bottom-9 ${
                              isMine ? 'right-0' : 'left-0'
                            } z-20 flex items-center gap-1 p-1.5 rounded-2xl bg-white dark:bg-[#181E2B] border border-slate-200 dark:border-[#263044] shadow-lg`}
                          >
                            {REACTION_CHOICES.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  toggleMessageReaction(chat.id, msg.id, emoji);
                                  setActiveReactionMsgId(null);
                                }}
                                className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-[#232B3B] text-base flex items-center justify-center cursor-pointer"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Bottom Quick Messaging Dock */}
        <footer className={`border-t px-3 sm:px-5 py-3 space-y-2.5 shrink-0 ${shade.cardBg}`}>
          {replyTarget && (
            <div className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-2xl border text-xs ${shade.subtleCardBg}`}>
              <div className="min-w-0">
                <p className={`font-bold ${shade.accentText}`}>
                  Replying to {replyTarget.senderName}
                </p>
                <p className="text-slate-500 dark:text-slate-300 truncate">
                  {replyTarget.text || 'Media message'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="Cancel reply"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* One-Tap Quick Replies Row */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={onEditQuickReplies}
              title="Customize quick replies"
              aria-label="Customize quick replies"
              className="min-h-[32px] min-w-[32px] px-2 rounded-xl text-slate-500 hover:text-blue-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => handleSendText(undefined, reply)}
                disabled={sending}
                className={`min-h-[32px] px-3.5 rounded-xl border text-xs font-semibold text-slate-700 dark:text-slate-100 whitespace-nowrap shrink-0 transition-all cursor-pointer ${shade.subtleCardBg} hover:brightness-95`}
              >
                {reply}
              </button>
            ))}
          </div>

          {showEmojiPicker && (
            <div className={`flex items-center gap-1.5 p-2 rounded-2xl border overflow-x-auto no-scrollbar ${shade.subtleCardBg}`}>
              {EMOJI_SHORTCUTS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setText((prev) => `${prev}${emoji}`)}
                  className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-white dark:hover:bg-white/10 text-lg flex items-center justify-center cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={(e) => handleSendText(e)} className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => onOpenSnapComposer(chat.id)}
              aria-label="Capture disappearing snap"
              title="Camera Snap"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 transition-colors shrink-0 cursor-pointer"
            >
              <Camera className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Send photo"
              title="Send photo"
              className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl text-slate-500 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <ImageIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setShowEmojiPicker((v) => !v)}
              aria-label="Insert emoji"
              className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl text-slate-500 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <Smile className="w-5 h-5" />
            </button>

            {recordingVoice ? (
              <div className="flex-1 min-h-[44px] px-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-between text-rose-600 dark:text-rose-300 text-sm">
                <span className="font-semibold">Recording voice note...</span>
                <span className="font-mono tabular-nums font-bold">
                  0:{String(voiceSec).padStart(2, '0')}
                </span>
              </div>
            ) : (
              <input
                type="text"
                value={text}
                maxLength={VALIDATION_LIMITS.MESSAGE_TEXT_MAX}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type a message or tap a quick reply..."
                className={`flex-1 min-h-[44px] px-4 rounded-2xl border text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none ${shade.inputBg}`}
              />
            )}

            {text.trim().length > 0 ? (
              <button
                type="submit"
                disabled={sending}
                aria-label="Send message"
                className={`min-h-[44px] min-w-[44px] px-4 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 disabled:opacity-60 text-white flex items-center justify-center shadow-sm ${shade.primaryShadow} transition-all shrink-0 cursor-pointer`}
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleToggleVoiceRecord}
                aria-label={recordingVoice ? 'Send voice note' : 'Record voice note'}
                className={`min-h-[44px] min-w-[44px] px-3.5 rounded-2xl flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                  recordingVoice
                    ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white'
                    : `${shade.subtleCardBg} border text-slate-700 dark:text-slate-200 hover:brightness-95`
                }`}
              >
                {recordingVoice ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
              </button>
            )}
          </form>
        </footer>
      </div>

      {/* Info Side Drawer */}
      {showInfoDrawer && (
        <aside className={`w-72 border-l p-5 hidden md:flex flex-col gap-5 shrink-0 ${shade.cardBg}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Chat Details
            </h3>
            <button
              type="button"
              onClick={() => setShowInfoDrawer(false)}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col items-center text-center pt-2">
            <Avatar src={peerAvatar} name={peerTitle} size="xl" />
            <h4 className="font-display text-base font-bold text-slate-900 dark:text-white mt-3">
              {peerTitle}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
              {peerProfile?.bio || 'Active ChitChat Go thread'}
            </p>
          </div>

          {canLiveCall && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleTriggerCall('audio')}
                className="min-h-[40px] rounded-2xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Voice</span>
              </button>
              <button
                type="button"
                onClick={() => handleTriggerCall('video')}
                className={`min-h-[40px] rounded-2xl bg-gradient-to-r ${shade.primaryGradient} text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Video</span>
              </button>
            </div>
          )}

          <div className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-white/10 text-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-300">
              <span>Chat streak</span>
              <span className="font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">
                {chat.streakCount} msgs 🔥
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-300">
              <span>Ephemeral snaps</span>
              <span className="font-semibold text-slate-900 dark:text-white">Auto-wipe on open</span>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-300">
              <span>Pinned</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {isPinned ? 'Yes' : 'No'}
              </span>
            </div>
          </div>

          {activeStoryGroup && (
            <button
              type="button"
              onClick={() => onOpenStoryGroup(activeStoryGroup)}
              className={`mt-auto w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer`}
            >
              <Clock className="w-4 h-4" />
              <span>Watch 24h Story</span>
            </button>
          )}
        </aside>
      )}

      {/* Ephemeral View-Once Snap Viewer */}
      {viewingSnap && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md aspect-[9/16] max-h-[88vh] rounded-3xl overflow-hidden bg-slate-900 shadow-2xl flex flex-col justify-between">
            {viewingSnap.mediaUrl ? (
              <img
                src={viewingSnap.mediaUrl}
                alt="Ephemeral Snap"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-blue-600 to-teal-500" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70 pointer-events-none" />

            <div className="relative z-10 p-5 flex items-center justify-between text-white">
              <div>
                <p className="text-sm font-bold">{viewingSnap.senderName}</p>
                <p className="text-xs text-amber-300">Disappearing Snap</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full border-2 border-amber-400 bg-black/40 flex items-center justify-center font-mono tabular-nums text-sm font-bold text-amber-300">
                  {snapCountdown}s
                </span>
                <button
                  type="button"
                  onClick={handleCloseSnapEarly}
                  aria-label="Close snap"
                  className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {viewingSnap.text && (
              <div className="relative z-10 p-6 text-center">
                <p className="inline-block px-4 py-2 rounded-2xl bg-black/65 backdrop-blur-md text-white text-base font-semibold">
                  {viewingSnap.text}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
