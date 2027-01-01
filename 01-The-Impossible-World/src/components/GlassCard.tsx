import { useCallback, useRef, useState, type PointerEvent } from 'react';
import { SITE_COPY } from '../data/content';
import { useHasFinePointer, usePrefersReducedMotion } from '../utils/hooks';

interface GlassCardProps {
  sealActivated: boolean;
  onBreakSeal: () => void;
  ready: boolean;
}

export function GlassCard({ sealActivated, onBreakSeal, ready }: GlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const hasFinePointer = useHasFinePointer();
  const reducedMotion = usePrefersReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!hasFinePointer || reducedMotion || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      setTilt({
        rx: (0.5 - py) * 10,
        ry: (px - 0.5) * 12,
        gx: px * 100,
        gy: py * 100,
      });
    },
    [hasFinePointer, reducedMotion]
  );

  const handlePointerLeave = useCallback(() => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  }, []);

  return (
    <div
      style={{
        perspective: '1100px',
      }}
      className={ready ? 'entrance-reveal entrance-reveal-delay-2' : 'opacity-0'}
    >
      <div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="glass-panel relative overflow-hidden rounded-2xl"
        style={{
          padding: 'var(--space-3) var(--space-4)',
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'transform 380ms var(--ease-power3)',
          transformStyle: 'preserve-3d',
          maxWidth: 480,
          width: '100%',
        }}
      >
        {/* Subtle cursor-tracking violet/ember glass sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(280px circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 138, 31, 0.14), rgba(61, 30, 109, 0.08) 45%, transparent 72%)`,
            transition: 'opacity 320ms ease',
          }}
        />

        <div className="relative z-10 flex flex-col gap-4 sm:gap-6">
          <div className="flex flex-col gap-2">
            <span
              className="type-label"
              style={{ color: 'var(--color-ember)' }}
            >
              {SITE_COPY.entrance.eyebrow}
            </span>
            <p
              className="type-body m-0"
              style={{ color: 'rgba(244, 239, 230, 0.88)' }}
            >
              {SITE_COPY.entrance.instruction}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              className="btn-ember"
              data-state={sealActivated ? 'success' : 'idle'}
              onClick={onBreakSeal}
              aria-live="polite"
            >
              {sealActivated ? (
                <>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 8.5L6.5 12L13 4.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>{SITE_COPY.entrance.ctaActivated}</span>
                </>
              ) : (
                <>
                  <span>{SITE_COPY.entrance.cta}</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
