import { SITE_COPY } from '../data/content';

interface RevelationOverlayProps {
  visible: boolean;
  onBeginAgain: () => void;
}

export function RevelationOverlay({
  visible,
  onBeginAgain,
}: RevelationOverlayProps) {
  return (
    <section
      aria-label="The Final Revelation"
      className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-end px-4 pb-8 pt-24 text-center sm:px-8 sm:pb-12"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(20px)',
        transition:
          'opacity 900ms var(--ease-expo), transform 1000ms var(--ease-expo)',
      }}
    >
      <div className="flex max-w-[820px] flex-col items-center gap-6">
        <span
          className="type-label"
          style={{ color: 'var(--color-ember)' }}
        >
          04 — The Final Revelation
        </span>

        <h2
          className="type-headline m-0"
          style={{
            textShadow: '0 8px 48px rgba(11, 14, 32, 0.78)',
          }}
        >
          {SITE_COPY.revelation.line}
        </h2>

        <div
          className="pt-2"
          style={{ pointerEvents: visible ? 'auto' : 'none' }}
        >
          <button
            type="button"
            className="btn-ember"
            onClick={onBeginAgain}
          >
            <span>{SITE_COPY.revelation.cta}</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M13 8A5 5 0 1 1 11.4 4.3M11.4 1.8V4.5H8.7"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
