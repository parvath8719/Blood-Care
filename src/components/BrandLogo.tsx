interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'vertical';
  showTagline?: boolean;
}

export function BrandLogo({
  variant = 'light',
  size = 'md',
  layout = 'horizontal',
  showTagline = true,
}: BrandLogoProps) {
  const iconDimensions =
    size === 'lg' ? { width: 46, height: 50 } : size === 'sm' ? { width: 28, height: 31 } : { width: 34, height: 37 };

  const titleColor = variant === 'dark' ? 'text-white' : 'text-[#252B36]';
  const taglineColor = variant === 'dark' ? 'text-stone-300' : 'text-stone-600';

  const titleClass =
    size === 'lg'
      ? 'text-2xl sm:text-[26px]'
      : size === 'sm'
      ? 'text-base sm:text-lg'
      : 'text-lg sm:text-xl';

  const taglineClass =
    size === 'lg'
      ? 'text-[10px] sm:text-[11px] tracking-[0.14em]'
      : size === 'sm'
      ? 'text-[8px] sm:text-[9px] tracking-[0.11em]'
      : 'text-[8.5px] sm:text-[9.5px] tracking-[0.11em]';

  return (
    <span
      className={`inline-flex whitespace-nowrap shrink-0 ${
        layout === 'vertical'
          ? 'flex-col items-center text-center gap-2'
          : 'items-center gap-2.5 sm:gap-3 text-left'
      }`}
    >
      {/* Life Drop Official Logo: Red Blood Drop with Centered White Medical Cross */}
      <svg
        width={iconDimensions.width}
        height={iconDimensions.height}
        viewBox="0 0 40 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="lifeDropFill" x1="12" y1="6" x2="30" y2="39" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D92741" />
            <stop offset="100%" stopColor="#C91F37" />
          </linearGradient>
        </defs>
        <path
          d="M20 2.5C20 2.5 5.5 17.4 5.5 27.5C5.5 35.51 11.99 41.5 20 41.5C28.01 41.5 34.5 35.51 34.5 27.5C34.5 17.4 20 2.5 20 2.5Z"
          fill="url(#lifeDropFill)"
        />
        <path
          d="M11.6 26.8C11.6 22.3 14.3 17.1 17.4 12.9"
          stroke="#FCEBED"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        <rect x="17.5" y="19" width="5" height="15" rx="0.9" fill="#FFFFFF" />
        <rect x="12.5" y="24" width="15" height="5" rx="0.9" fill="#FFFFFF" />
      </svg>

      <span className="flex flex-col leading-none">
        <span className={`font-display font-bold tracking-tight ${titleClass} ${titleColor}`}>
          BloodCare
        </span>
        {showTagline && (
          <span className={`mt-1 font-semibold uppercase ${taglineClass} ${taglineColor}`}>
            EVERY DROP CONNECTS A LIFE
          </span>
        )}
      </span>
    </span>
  );
}
