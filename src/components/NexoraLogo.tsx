import { useSettings } from '../context/SettingsContext';
import { DEFAULT_NEXORA_WORDMARK } from '../lib/settingsDefaults';

interface NexoraLogoProps {
  size?: number;
  showWordmark?: boolean;
  variant?: 'auto' | 'light' | 'dark';
  className?: string;
}

export function NexoraLogo({
  size = 28,
  showWordmark = true,
  variant = 'auto',
  className = '',
}: NexoraLogoProps) {
  const { settings, effectiveTheme } = useSettings();
  const activeMode = variant === 'auto' ? effectiveTheme : variant;

  const customLogo =
    activeMode === 'dark'
      ? settings.branding.darkLogoDataUrl || settings.branding.lightLogoDataUrl
      : settings.branding.lightLogoDataUrl || settings.branding.darkLogoDataUrl;

  const wordmark = settings.branding.customWordmark.trim() || DEFAULT_NEXORA_WORDMARK;

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      {customLogo ? (
        <img
          src={customLogo}
          alt={wordmark}
          style={{ width: size, height: size }}
          className="object-contain rounded-md shrink-0"
        />
      ) : (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="nexoraBlueGrad"
              x1="4"
              y1="4"
              x2="32"
              y2="32"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor={settings.theme.accentColor || '#2563EB'} />
              <stop offset="100%" stopColor="#0EA5E9" />
            </linearGradient>
          </defs>
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill={activeMode === 'dark' ? '#1E293B' : '#0B1220'}
          />
          <path
            d="M10.5 25V11.8C10.5 11.2 11.2 10.9 11.6 11.3L24.4 24.7C24.8 25.1 25.5 24.8 25.5 24.2V11"
            stroke="url(#nexoraBlueGrad)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="25.5" cy="11" r="2.2" fill="#FFFFFF" />
          <circle cx="10.5" cy="25" r="2" fill="#38BDF8" />
        </svg>
      )}
      {showWordmark && (
        <span
          className={`font-display text-[19px] font-bold tracking-[0.14em] whitespace-nowrap ${
            activeMode === 'dark' ? 'text-white' : 'text-[#0B1220]'
          }`}
        >
          {wordmark}
        </span>
      )}
    </span>
  );
}
