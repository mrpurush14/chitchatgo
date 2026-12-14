import { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  hasActiveStory?: boolean;
  storyViewed?: boolean;
  isOnline?: boolean;
  onClick?: () => void;
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-16 h-16 text-lg',
};

const RING_PAD = {
  xs: 'p-[1.5px]',
  sm: 'p-[2px]',
  md: 'p-[2.5px]',
  lg: 'p-[3px]',
  xl: 'p-[3px]',
};

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export function Avatar({
  src,
  name,
  size = 'md',
  hasActiveStory = false,
  storyViewed = false,
  isOnline = false,
  onClick,
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  const ringClass = hasActiveStory
    ? storyViewed
      ? 'bg-slate-300 dark:bg-slate-600'
      : 'bg-gradient-to-tr from-sky-500 via-indigo-500 to-teal-400'
    : 'bg-transparent';

  const content = (
    <div className="relative inline-flex shrink-0">
      <div className={`rounded-full ${RING_PAD[size]} ${ringClass}`}>
        <div
          className={`${SIZE_CLASSES[size]} rounded-full overflow-hidden flex items-center justify-center font-display font-bold bg-gradient-to-br from-sky-100 via-indigo-100 to-teal-100 dark:from-[#263254] dark:to-[#1C3340] text-indigo-900 dark:text-slate-100 border-2 border-white dark:border-[#1E2944]`}
        >
          {src && !imgError ? (
            <img
              src={src}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{getInitials(name)}</span>
          )}
        </div>
      </div>

      {isOnline && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white dark:border-[#1E2944]"
        />
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        aria-label={`Open ${name}`}
        className="inline-flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 cursor-pointer transition-transform hover:scale-105 active:scale-95"
      >
        {content}
      </button>
    );
  }

  return content;
}
