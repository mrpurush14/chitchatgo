import { FormEvent, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Pause, Play, Send, Trash2, X } from 'lucide-react';
import {
  deleteTemporaryStory,
  recordStoryView,
  subscribeStoryViews,
} from '../services/messagingService';
import { StoryView, TempStory, UserPublic } from '../types/chat';
import { Avatar } from './Avatar';
import { StoryGroup } from './StoriesStrip';

interface StoryViewerModalProps {
  group: StoryGroup;
  currentUser: UserPublic;
  onClose: () => void;
  onReplyToStory: (story: TempStory, replyText: string) => Promise<void>;
}

const STORY_DURATION_MS = 5000;
const QUICK_REACTIONS = ['🔥', '💖', '😂', '😮', '🫶'];

function formatExpiryCountdown(expiresAt?: { toMillis?: () => number } | null): string {
  const ms = (expiresAt?.toMillis?.() ?? Date.now()) - Date.now();
  if (ms <= 0) return 'Expiring soon';
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `Expires in ${hours}h ${minutes}m`;
  return `Expires in ${minutes}m`;
}

function formatPostedAgo(createdAt?: { toMillis?: () => number } | null): string {
  const ms = Date.now() - (createdAt?.toMillis?.() ?? Date.now());
  if (ms < 60_000) return 'Just now';
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ago`;
  return `${Math.floor(ms / 3_600_000)}h ago`;
}

export function StoryViewerModal({
  group,
  currentUser,
  onClose,
  onReplyToStory,
}: StoryViewerModalProps) {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [burstEmoji, setBurstEmoji] = useState<string | null>(null);
  const [showViewers, setShowViewers] = useState(false);
  const [views, setViews] = useState<StoryView[]>([]);

  const stories = group.stories;
  const activeStory = stories[Math.min(index, Math.max(0, stories.length - 1))];
  const isOwner = activeStory?.authorId === currentUser.uid && !activeStory?.isShowcase;

  // Record story view
  useEffect(() => {
    if (!activeStory) return;
    recordStoryView(activeStory.id, currentUser).catch(() => {});
  }, [activeStory?.id, currentUser]);

  // Subscribe viewers if author owns story
  useEffect(() => {
    if (!activeStory || activeStory.authorId !== currentUser.uid) {
      setViews([]);
      return;
    }
    const unsub = subscribeStoryViews(activeStory.id, setViews);
    return unsub;
  }, [activeStory?.id, activeStory?.authorId, currentUser.uid]);

  // Auto-advance timer
  useEffect(() => {
    if (!activeStory || paused || showViewers) return;
    const stepMs = 50;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (stepMs / STORY_DURATION_MS) * 100;
        if (next >= 100) {
          if (index < stories.length - 1) {
            setIndex((i) => i + 1);
            return 0;
          }
          onClose();
          return 100;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [activeStory, paused, showViewers, index, stories.length, onClose]);

  useEffect(() => {
    setProgress(0);
  }, [index]);

  if (!activeStory) return null;

  const handlePrev = () => {
    if (index > 0) {
      setIndex((i) => i - 1);
    } else {
      setProgress(0);
    }
  };

  const handleNext = () => {
    if (index < stories.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  const handleReact = async (emoji: string) => {
    setBurstEmoji(emoji);
    window.setTimeout(() => setBurstEmoji(null), 900);
    await recordStoryView(activeStory.id, currentUser, emoji).catch(() => {});
  };

  const handleSubmitReply = async (e: FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean || sendingReply) return;
    setSendingReply(true);
    try {
      await onReplyToStory(activeStory, clean);
      setReplyText('');
      onClose();
    } finally {
      setSendingReply(false);
    }
  };

  const handleDelete = async () => {
    await deleteTemporaryStory(activeStory.id);
    if (stories.length <= 1) {
      onClose();
    } else {
      setIndex(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-0 sm:p-4">
      <div className="relative w-full h-full sm:h-auto sm:max-w-md sm:aspect-[9/16] sm:max-h-[90vh] sm:rounded-3xl overflow-hidden bg-slate-900 flex flex-col justify-between shadow-2xl">
        {/* Story Visual Backdrop */}
        {activeStory.mediaUrl ? (
          <img
            src={activeStory.mediaUrl}
            alt={activeStory.caption || activeStory.authorName}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div
            className={`absolute inset-0 bg-gradient-to-br ${
              activeStory.bgGradient || 'from-blue-600 via-indigo-600 to-teal-500'
            }`}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/80 pointer-events-none" />

        {/* Tap Navigation Zones */}
        <button
          type="button"
          aria-label="Previous story"
          onClick={handlePrev}
          className="absolute inset-y-20 left-0 w-1/3 z-10 cursor-pointer focus:outline-none"
        />
        <button
          type="button"
          aria-label="Next story"
          onClick={handleNext}
          className="absolute inset-y-20 right-0 w-1/3 z-10 cursor-pointer focus:outline-none"
        />

        {/* Top Header + Progress Segments */}
        <div className="relative z-20 p-4 space-y-3">
          <div className="flex items-center gap-1.5">
            {stories.map((s, i) => {
              const width = i < index ? 100 : i === index ? progress : 0;
              return (
                <div
                  key={s.id}
                  className="flex-1 h-1 rounded-full bg-white/30 overflow-hidden"
                >
                  <div
                    style={{ width: `${width}%` }}
                    className="h-full bg-white transition-none"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar src={activeStory.authorAvatar} name={activeStory.authorName} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{activeStory.authorName}</p>
                <p className="text-[11px] text-white/75 font-mono tabular-nums">
                  {formatPostedAgo(activeStory.createdAt)} · {formatExpiryCountdown(activeStory.expiresAt)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume story' : 'Pause story'}
                className="min-h-[40px] min-w-[40px] rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete temporary story"
                  className="min-h-[40px] min-w-[40px] rounded-full hover:bg-rose-500/30 text-rose-200 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close story viewer"
                className="min-h-[40px] min-w-[40px] rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Center Emoji Reaction Burst */}
        {burstEmoji && (
          <div className="relative z-20 flex items-center justify-center pointer-events-none">
            <span className="text-6xl animate-bounce">{burstEmoji}</span>
          </div>
        )}

        {/* Bottom Caption, Reactions & Direct Reply */}
        <div className="relative z-20 p-4 space-y-3">
          {activeStory.caption && (
            <div className="text-center px-2">
              <p className="inline-block px-4 py-2 rounded-2xl bg-black/55 backdrop-blur-md text-white text-sm font-medium leading-snug">
                {activeStory.caption}
              </p>
            </div>
          )}

          {isOwner ? (
            <button
              type="button"
              onClick={() => setShowViewers((v) => !v)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/20 backdrop-blur-md text-white text-xs font-semibold flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Eye className="w-4 h-4" />
                <span>Story Viewers</span>
              </span>
              <span className="font-mono tabular-nums">{views.length}</span>
            </button>
          ) : (
            <>
              <div className="flex items-center justify-center gap-2">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleReact(emoji)}
                    className="min-h-[40px] min-w-[40px] rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-lg flex items-center justify-center transition-transform active:scale-125 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmitReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setPaused(true)}
                  onBlur={() => setPaused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${activeStory.authorName.split(' ')[0]}...`}
                  className="flex-1 min-h-[44px] px-4 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 text-sm text-white placeholder:text-white/70 focus:outline-none focus:border-blue-400"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sendingReply}
                  aria-label="Send story reply"
                  className="min-h-[44px] min-w-[44px] rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 disabled:opacity-50 text-white flex items-center justify-center shadow-sm shadow-blue-600/25 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>

        {/* Desktop Prev / Next Arrows */}
        {index > 0 && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous slide"
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 text-white items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {index < stories.length - 1 && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next slide"
            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 text-white items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Story Viewers Sheet */}
        {showViewers && (
          <div className="absolute inset-x-0 bottom-0 z-30 max-h-[60%] bg-gradient-to-b from-white to-[#F2F6FF] dark:from-[#1E2944] dark:to-[#162038] border-t border-indigo-200 dark:border-indigo-700/50 rounded-t-3xl p-5 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Viewed by {views.length}
              </h4>
              <button
                type="button"
                onClick={() => setShowViewers(false)}
                className="p-1.5 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-indigo-100/60 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2.5">
              {views.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                  No views recorded yet.
                </p>
              ) : (
                views.map((v) => (
                  <div key={v.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={v.viewerAvatar} name={v.viewerName} size="sm" />
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {v.viewerName}
                      </span>
                    </div>
                    {v.reaction && <span className="text-base">{v.reaction}</span>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
