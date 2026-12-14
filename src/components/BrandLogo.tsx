interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="ccg_grad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" />
            <stop offset="0.55" stopColor="#4F46E5" />
            <stop offset="1" stopColor="#14B8A6" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="32" height="32" rx="11" fill="url(#ccg_grad)" />
        <path
          d="M11.5 14.2C11.5 11.88 13.45 10 15.85 10H22.15C24.55 10 26.5 11.88 26.5 14.2V18.4C26.5 20.72 24.55 22.6 22.15 22.6H16.9L12.6 25.8C12.1 26.17 11.5 25.81 11.5 25.2V14.2Z"
          fill="white"
        />
        <circle cx="16" cy="16.3" r="1.35" fill="#2563EB" />
        <circle cx="19.3" cy="16.3" r="1.35" fill="#4F46E5" />
        <circle cx="22.6" cy="16.3" r="1.35" fill="#14B8A6" />
      </svg>
      {!compact && (
        <span className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          ChitChat{' '}
          <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-teal-500 dark:from-blue-400 dark:via-cyan-400 dark:to-teal-300 bg-clip-text text-transparent">
            Go
          </span>
        </span>
      )}
    </div>
  );
}
