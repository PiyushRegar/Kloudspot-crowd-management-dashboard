import { cn } from '@/lib/utils';

interface KloudspotLogoProps {
  className?: string;
}

/** Brand mark and wordmark matching the Figma header and sidebar. */
export function KloudspotLogo({ className }: KloudspotLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2 select-none', className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M14 3C7.925 3 3 7.477 3 13c0 2.75 1.224 5.24 3.204 7.054L5.2 24.5l4.682-1.76A11.86 11.86 0 0 0 14 23c6.075 0 11-4.477 11-10S20.075 3 14 3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M10.5 14.5a4.5 4.5 0 0 1 7 0M12.5 16.8a1.8 1.8 0 0 1 3 0"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="14" cy="10.5" r="1.4" fill="currentColor" />
      </svg>
      <span className="text-xl font-semibold tracking-tight">kloudspot</span>
    </div>
  );
}
