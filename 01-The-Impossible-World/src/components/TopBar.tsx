import { SITE_COPY } from '../data/content';

interface TopBarProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSkipIntro: () => void;
  showSkipIntro?: boolean;
  darkInk?: boolean;
  ready: boolean;
}

export function TopBar({
  soundEnabled,
  onToggleSound,
  onSkipIntro,
  showSkipIntro = true,
  darkInk = false,
  ready,
}: TopBarProps) {
  const ink = darkInk ? 'var(--color-ink-dark)' : 'var(--color-ink-light)';
  const btnStyle = darkInk
    ? {
        color: 'var(--color-ink-dark)',
        borderColor: 'rgba(21, 26, 54, 0.28)',
        backgroundColor: 'rgba(244, 239, 230, 0.45)',
      }
    : undefined;
  return (
    <header
      className={`pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6 ${
        ready ? 'entrance-reveal' : 'opacity-0'
      }`}
    >
      <div className="pointer-events-auto flex items-center gap-2">
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: 8,
            height: 8,
            borderRadius: '9999px',
            backgroundColor: 'var(--color-ember)',
            boxShadow: '0 0 12px var(--color-ember)',
          }}
        />
        <span
          className="type-label"
          style={{
            color: ink,
            transition: 'color 480ms var(--ease-power3)',
          }}
        >
          {SITE_COPY.brand}
        </span>
      </div>

      <nav
        aria-label="Exhibition controls"
        className="pointer-events-auto flex items-center gap-2 sm:gap-4"
      >
        {showSkipIntro && (
          <button
            type="button"
            className="link-quiet"
            onClick={onSkipIntro}
          >
            {SITE_COPY.skipIntro}
          </button>
        )}

        <button
          type="button"
          className="btn-ghost"
          style={btnStyle}
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}
          data-state={soundEnabled ? 'success' : 'idle'}
        >
          {soundEnabled ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 6H5L8.5 3V13L5 10H2.5V6Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M11 5.5C12.1 6.6 12.1 9.4 11 10.5M12.8 3.8C14.8 5.8 14.8 10.2 12.8 12.2"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 6H5L8.5 3V13L5 10H2.5V6Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M11 6L14 10M14 6L11 10"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          )}
          <span className="hidden sm:inline">
            {soundEnabled ? SITE_COPY.soundOn : SITE_COPY.soundOff}
          </span>
        </button>
      </nav>
    </header>
  );
}
