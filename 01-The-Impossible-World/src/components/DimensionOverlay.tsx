import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface DimensionOverlayProps {
  progressRef: MutableRefObject<number>;
  isLightMode: boolean;
  onLightModeChange: (light: boolean) => void;
  revealClicked: boolean;
  onRevealTruth: () => void;
}

function bandOpacity(p: number, start: number, peakIn: number, peakOut: number, end: number): number {
  if (p <= start || p >= end) return 0;
  if (p < peakIn) return (p - start) / (peakIn - start);
  if (p > peakOut) return (end - p) / (end - peakOut);
  return 1;
}

export function DimensionOverlay({
  progressRef,
  isLightMode,
  onLightModeChange,
  revealClicked,
  onRevealTruth,
}: DimensionOverlayProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef(isLightMode);

  const [uiProgress, setUiProgress] = useState(0);

  useEffect(() => {
    lightRef.current = isLightMode;
  }, [isLightMode]);

  useEffect(() => {
    if (!trackRef.current || !pinnedRef.current) return;

    // Enable document scroll only during The Hidden Dimension
    document.documentElement.classList.add('dimension-scroll-active');
    window.scrollTo(0, 0);
    progressRef.current = 0;

    const trigger = ScrollTrigger.create({
      trigger: trackRef.current,
      start: 'top top',
      end: '+=500%',
      pin: pinnedRef.current,
      scrub: 1,
      anticipatePin: 1,
      onUpdate: (self) => {
        const p = self.progress;
        progressRef.current = p;
        setUiProgress(p);

        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleY(${p})`;
        }

        // Switch text & header controls to dark ink #151A36 when sky turns light/bright orange
        const nextLight = p >= 0.63;
        if (nextLight !== lightRef.current) {
          lightRef.current = nextLight;
          onLightModeChange(nextLight);
        }
      },
    });

    return () => {
      trigger.kill();
      document.documentElement.classList.remove('dimension-scroll-active');
      window.scrollTo(0, 0);
      onLightModeChange(false);
    };
  }, [onLightModeChange, progressRef]);

  const w1 = bandOpacity(uiProgress, -0.05, 0.0, 0.16, 0.28);
  const w2 = bandOpacity(uiProgress, 0.22, 0.30, 0.44, 0.56);
  const w3 = bandOpacity(uiProgress, 0.54, 0.64, 1.0, 1.05);

  const showHint = uiProgress < 0.12;
  const showCta = uiProgress >= 0.88;
  const ink = isLightMode ? 'var(--color-ink-dark)' : 'var(--color-ink-light)';
  const subtleInk = isLightMode
    ? 'rgba(21, 26, 54, 0.65)'
    : 'rgba(244, 239, 230, 0.68)';
  const trackColor = isLightMode
    ? 'rgba(21, 26, 54, 0.18)'
    : 'rgba(244, 239, 230, 0.18)';
  const fillColor = isLightMode
    ? 'var(--color-ink-dark)'
    : 'var(--color-ember)';

  return (
    <>
      <div ref={trackRef} className="pointer-events-none relative z-20 w-full">
        <div
          ref={pinnedRef}
          className="pointer-events-none flex h-screen w-full flex-col items-center justify-center px-6 text-center"
        >
          {/* World headlines — one crisp short line per world */}
          <div className="relative flex w-full max-w-[960px] items-center justify-center" style={{ minHeight: 160 }}>
            <h2
              className="type-headline m-0"
              style={{
                position: 'absolute',
                opacity: w1,
                transform: `translateY(${(1 - w1) * 20}px)`,
                color: ink,
                textShadow: isLightMode ? 'none' : '0 8px 36px rgba(11, 14, 32, 0.65)',
                transition: 'color 480ms var(--ease-power3)',
              }}
            >
              Some things wait.
            </h2>
            <h2
              className="type-headline m-0"
              style={{
                position: 'absolute',
                opacity: w2,
                transform: `translateY(${(1 - w2) * 20}px)`,
                color: ink,
                textShadow: isLightMode ? 'none' : '0 8px 36px rgba(11, 14, 32, 0.65)',
                transition: 'color 480ms var(--ease-power3)',
              }}
            >
              Even the sea looks down.
            </h2>
            <h2
              className="type-headline m-0"
              style={{
                position: 'absolute',
                opacity: w3,
                transform: `translateY(${(1 - w3) * 20}px)`,
                color: ink,
                textShadow: isLightMode ? 'none' : '0 8px 36px rgba(11, 14, 32, 0.45)',
                transition: 'color 480ms var(--ease-power3)',
              }}
            >
              Then, the light.
            </h2>
          </div>
        </div>
      </div>

      {/* Fixed UI siblings outside GSAP pin-spacer so pointer events are never blocked */}
      {/* Scroll hint at start */}
      <div
        aria-hidden={!showHint}
        className="pointer-events-none fixed inset-x-0 bottom-8 z-30 flex flex-col items-center gap-2"
        style={{
          opacity: showHint ? 1 : 0,
          transform: `translateY(${showHint ? 0 : 12}px)`,
          transition: 'opacity 420ms var(--ease-power3), transform 420ms var(--ease-power3)',
        }}
      >
        <span className="type-label" style={{ color: subtleInk }}>
          Scroll
        </span>
        <svg
          width="16"
          height="24"
          viewBox="0 0 16 24"
          fill="none"
          style={{ color: subtleInk }}
          aria-hidden="true"
        >
          <path
            d="M8 3V19M8 19L3 14M8 19L13 14"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Thin right-edge scroll progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-4 top-1/2 z-30 -translate-y-1/2 sm:right-8"
        style={{
          width: 2,
          height: 160,
          backgroundColor: trackColor,
          borderRadius: 9999,
          overflow: 'hidden',
          transition: 'background-color 480ms var(--ease-power3)',
        }}
      >
        <div
          ref={progressBarRef}
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: fillColor,
            transformOrigin: 'top center',
            transform: `scaleY(${uiProgress})`,
            transition: 'background-color 480ms var(--ease-power3)',
          }}
        />
      </div>

      {/* End-of-journey CTA for Phase 5 */}
      <div
        className="fixed inset-x-0 bottom-12 z-30 flex justify-center"
        style={{
          opacity: showCta ? 1 : 0,
          transform: `translateY(${showCta ? 0 : 16}px)`,
          pointerEvents: showCta ? 'auto' : 'none',
          transition:
            'opacity 500ms var(--ease-expo), transform 600ms var(--ease-expo)',
        }}
      >
        <button
          type="button"
          className="btn-ember"
          data-state={revealClicked ? 'success' : 'idle'}
          onClick={onRevealTruth}
          style={
            isLightMode
              ? {
                  borderColor: 'rgba(21, 26, 54, 0.24)',
                  boxShadow: '0 12px 32px rgba(21, 26, 54, 0.16)',
                }
              : undefined
          }
        >
          {revealClicked ? (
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
              <span>Ready</span>
            </>
          ) : (
            <>
              <span>Reveal the truth</span>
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
    </>
  );
}
