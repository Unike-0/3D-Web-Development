import { useEffect, useState } from 'react';
import { SITE_COPY } from '../data/content';

interface LoadingScreenProps {
  progress: number;
  done: boolean;
}

export function LoadingScreen({ progress, done }: LoadingScreenProps) {
  const [mounted, setMounted] = useState(true);
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setMounted(false), 1100);
    return () => window.clearTimeout(timer);
  }, [done]);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading ${SITE_COPY.brand}: ${clamped} percent`}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6"
      style={{
        background:
          'radial-gradient(circle at 50% 48%, rgba(61, 30, 109, 0.28) 0%, var(--color-dusk) 48%, var(--color-dusk-deep) 100%)',
        opacity: done ? 0 : 1,
        pointerEvents: done ? 'none' : 'auto',
        transition: 'opacity 950ms var(--ease-expo)',
      }}
    >
      {/* Subtle rotating meridian ring */}
      <div
        aria-hidden="true"
        className="mb-8 flex items-center justify-center"
        style={{
          width: 96,
          height: 96,
          borderRadius: '9999px',
          border: '1px solid rgba(244, 239, 230, 0.14)',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: -1,
            borderRadius: '9999px',
            border: '1px solid transparent',
            borderTopColor: 'var(--color-ember)',
            transform: `rotate(${clamped * 3.6}deg)`,
            transition: 'transform 420ms var(--ease-power3)',
          }}
        />
        <span
          className="type-label"
          style={{ color: 'var(--color-ink-light)', opacity: 0.9 }}
        >
          {clamped}%
        </span>
      </div>

      <p
        className="type-headline mb-6 text-center"
        style={{
          fontSize: 'var(--text-headline)',
          letterSpacing: '-0.02em',
          color: 'var(--color-ink-light)',
          transform: done ? 'translateY(-16px)' : 'translateY(0)',
          transition: 'transform 950ms var(--ease-expo)',
        }}
      >
        {SITE_COPY.brand}
      </p>

      {/* Progress track */}
      <div
        aria-hidden="true"
        style={{
          width: 'min(288px, 72vw)',
          height: 2,
          backgroundColor: 'rgba(244, 239, 230, 0.12)',
          overflow: 'hidden',
          borderRadius: 9999,
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: '100%',
            background:
              'linear-gradient(90deg, var(--color-violet) 0%, var(--color-ember) 75%, var(--color-ink-light) 100%)',
            boxShadow: '0 0 16px var(--ember-glow)',
            transition: 'width 420ms var(--ease-power3)',
          }}
        />
      </div>

      <p
        className="type-label mt-4 text-center"
        style={{ color: 'rgba(244, 239, 230, 0.68)' }}
      >
        {done ? SITE_COPY.loading.ready : SITE_COPY.loading.label}
      </p>
    </div>
  );
}
