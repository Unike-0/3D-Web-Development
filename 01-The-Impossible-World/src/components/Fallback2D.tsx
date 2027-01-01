import { SITE_COPY } from '../data/content';

interface Fallback2DProps {
  sealActivated: boolean;
  onBreakSeal: () => void;
}

export function Fallback2D({ sealActivated, onBreakSeal }: Fallback2DProps) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 flex items-center justify-center overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 48%, rgba(61, 30, 109, 0.36) 0%, var(--color-dusk) 50%, var(--color-dusk-deep) 100%)',
      }}
    >
      <div
        className="fallback-pulse relative"
        style={{
          width: 'min(74vw, 620px)',
          height: 'min(74vw, 620px)',
          filter: sealActivated ? 'brightness(1.25)' : 'brightness(1)',
          transition: 'filter 700ms var(--ease-expo)',
        }}
      >
        {/* Outer violet-ember aura */}
        <div
          style={{
            position: 'absolute',
            inset: '-16%',
            borderRadius: '9999px',
            background:
              'radial-gradient(circle, rgba(255, 138, 31, 0.16) 0%, rgba(61, 30, 109, 0.32) 48%, transparent 72%)',
          }}
        />
        {/* 2D obsidian sphere with hand-drawn golden cracks */}
        <button
          type="button"
          onClick={onBreakSeal}
          aria-label={SITE_COPY.entrance.sphereAriaLabel}
          className="relative h-full w-full cursor-pointer rounded-full border-0 p-0 focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#FF8A1F]"
          style={{
            background:
              'radial-gradient(circle at 32% 28%, rgba(61, 30, 109, 0.52) 0%, var(--color-dusk) 32%, var(--color-dusk-deep) 74%)',
            boxShadow:
              '0 0 96px rgba(61, 30, 109, 0.48), inset 0 0 64px rgba(11, 14, 32, 0.92), inset -24px -24px 64px rgba(61, 30, 109, 0.32)',
          }}
        >
          <svg
            viewBox="0 0 400 400"
            className="h-full w-full rounded-full"
            fill="none"
          >
            <defs>
              <filter id="emberBlur" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <g filter="url(#emberBlur)" stroke="#FF8A1F" strokeLinecap="round">
              <path
                d="M110 42 L152 108 L142 158 L194 214 L244 202 L292 268 L338 308"
                strokeWidth="3.2"
              />
              <path
                d="M142 158 L88 192 L62 246"
                strokeWidth="2.1"
                opacity="0.85"
              />
              <path
                d="M194 214 L182 288 L156 352"
                strokeWidth="2.6"
              />
              <path
                d="M244 202 L274 146 L316 122 L348 134"
                strokeWidth="2.2"
                opacity="0.85"
              />
              <path
                d="M152 108 L216 90 L254 54"
                strokeWidth="1.6"
                opacity="0.72"
              />
            </g>
            <g stroke="#F4EFE6" strokeLinecap="round" opacity="0.9">
              <path
                d="M110 42 L152 108 L142 158 L194 214 L244 202 L292 268 L338 308"
                strokeWidth="1"
              />
              <path d="M194 214 L182 288 L156 352" strokeWidth="0.9" />
            </g>
          </svg>
        </button>
      </div>
    </div>
  );
}
