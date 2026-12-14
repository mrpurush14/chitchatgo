import { Clock, Plus } from 'lucide-react';
import { ColorShadeTheme } from '../lib/colorShades';
import { UserPublic } from '../types/chat';
import { Avatar } from './Avatar';
import { StoryGroup } from './StoriesStrip';

interface StoriesDiscoverViewProps {
  currentUser: UserPublic;
  storyGroups: StoryGroup[];
  shade: ColorShadeTheme;
  onAddStory: () => void;
  onOpenStoryGroup: (group: StoryGroup) => void;
}

function formatExpiresIn(expiresAt?: { toMillis?: () => number } | null): string {
  const ms = (expiresAt?.toMillis?.() ?? Date.now()) - Date.now();
  if (ms <= 0) return 'Expiring';
  const hrs = Math.floor(ms / 3_600_000);
  const mins = Math.floor((ms % 3_600_000) / 60_000);
  return hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
}

export function StoriesDiscoverView({
  currentUser,
  storyGroups,
  shade,
  onAddStory,
  onOpenStoryGroup,
}: StoriesDiscoverViewProps) {
  return (
    <div className={`h-full overflow-y-auto velo-scrollbar p-5 sm:p-8 ${shade.appCanvas}`}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              24h Temporary Stories
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Moments auto-vanish in 24 hours · Tap any story to react or reply in chat
            </p>
          </div>
          <button
            type="button"
            onClick={onAddStory}
            className={`min-h-[44px] px-5 py-2 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 text-white text-sm font-semibold flex items-center gap-2 shadow-sm ${shade.primaryShadow} transition-all cursor-pointer`}
          >
            <Plus className="w-4 h-4" />
            <span>Post Story</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {/* Add Story Card */}
          <button
            type="button"
            onClick={onAddStory}
            className={`aspect-[9/14] rounded-3xl border-2 border-dashed p-4 flex flex-col items-center justify-center text-center gap-3 transition-all cursor-pointer ${shade.cardBg} hover:border-indigo-400`}
          >
            <Avatar src={currentUser.photoURL} name={currentUser.displayName} size="lg" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Add to Story
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                Snap photo or mood card
              </p>
            </div>
            <span className={`w-10 h-10 rounded-full bg-gradient-to-r ${shade.primaryGradient} text-white flex items-center justify-center shadow-sm`}>
              <Plus className="w-5 h-5" />
            </span>
          </button>

          {/* Active Story Cards */}
          {storyGroups.map((group) => {
            const latest = group.stories[0];
            if (!latest) return null;
            return (
              <button
                key={group.authorKey}
                type="button"
                onClick={() => onOpenStoryGroup(group)}
                className="group relative aspect-[9/14] rounded-3xl overflow-hidden bg-indigo-950 text-left shadow-md shadow-indigo-950/15 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500"
              >
                {latest.mediaUrl ? (
                  <img
                    src={latest.mediaUrl}
                    alt={latest.caption || group.authorName}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${
                      latest.bgGradient || 'from-blue-600 to-teal-500'
                    }`}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/45" />

                <div className="relative z-10 h-full p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <Avatar
                      src={group.authorAvatar}
                      name={group.authorName}
                      size="sm"
                      hasActiveStory
                      storyViewed={!group.hasUnviewed}
                    />
                    <span className="text-[11px] font-mono tabular-nums text-white/90 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatExpiresIn(latest.expiresAt)}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-white truncate">
                      {group.authorName}
                    </p>
                    <p className="text-xs text-white/85 line-clamp-2 mt-0.5">
                      {latest.caption || `${group.stories.length} update${group.stories.length > 1 ? 's' : ''}`}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
