import { Plus } from 'lucide-react';
import { ColorShadeTheme } from '../lib/colorShades';
import { TempStory, UserPublic } from '../types/chat';
import { Avatar } from './Avatar';

export interface StoryGroup {
  authorKey: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  stories: TempStory[];
  hasUnviewed: boolean;
}

interface StoriesStripProps {
  currentUser: UserPublic;
  storyGroups: StoryGroup[];
  viewedStoryIds: Set<string>;
  shade: ColorShadeTheme;
  onAddStory: () => void;
  onOpenGroup: (group: StoryGroup) => void;
}

export function StoriesStrip({
  currentUser,
  storyGroups,
  shade,
  onAddStory,
  onOpenGroup,
}: StoriesStripProps) {
  const myGroup = storyGroups.find(
    (g) => g.authorId === currentUser.uid && !g.stories[0]?.isShowcase
  );
  const friendGroups = storyGroups.filter((g) => g !== myGroup);

  return (
    <div className={`px-4 py-3 border-b ${shade.stripBg}`}>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-bold tracking-wide text-slate-700 dark:text-slate-200">
          24h Stories
        </h2>
        <span className={`text-[11px] font-semibold tabular-nums ${shade.accentText}`}>
          {storyGroups.reduce((acc, g) => acc + g.stories.length, 0)} live
        </span>
      </div>

      <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pb-1">
        {/* Current User Story / Add Story */}
        <div className="flex flex-col items-center gap-1.5 shrink-0 w-16">
          <div className="relative">
            <Avatar
              src={currentUser.photoURL}
              name={currentUser.displayName}
              size="lg"
              hasActiveStory={Boolean(myGroup)}
              storyViewed={myGroup ? !myGroup.hasUnviewed : false}
              onClick={myGroup ? () => onOpenGroup(myGroup) : onAddStory}
            />
            <button
              type="button"
              onClick={onAddStory}
              aria-label="Add temporary 24h story"
              className={`absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 text-white border-2 border-white dark:border-[#1E2944] flex items-center justify-center shadow-sm cursor-pointer transition-transform active:scale-95`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate w-full text-center">
            {myGroup ? 'Your story' : 'Add story'}
          </span>
        </div>

        {/* Friend & Showcase Stories */}
        {friendGroups.map((group) => (
          <div key={group.authorKey} className="flex flex-col items-center gap-1.5 shrink-0 w-16">
            <Avatar
              src={group.authorAvatar}
              name={group.authorName}
              size="lg"
              hasActiveStory
              storyViewed={!group.hasUnviewed}
              onClick={() => onOpenGroup(group)}
            />
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate w-full text-center">
              {group.authorName.split(' ')[0]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
