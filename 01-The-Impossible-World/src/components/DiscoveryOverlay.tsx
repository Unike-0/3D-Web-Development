import { useCallback, useRef } from 'react';
import { SITE_COPY, type ArtifactItem } from '../data/content';

interface DiscoveryOverlayProps {
  isSmall: boolean;
  hoveredId: string | null;
  selectedId: string | null;
  discoveredIds: string[];
  mobileIndex: number;
  goDeeperClicked: boolean;
  onHoverObject: (id: string | null) => void;
  onSelectObject: (id: string) => void;
  onClosePanel: () => void;
  onPrevMobile: () => void;
  onNextMobile: () => void;
  onGoDeeper: () => void;
}

export function DiscoveryOverlay({
  isSmall,
  hoveredId,
  selectedId,
  discoveredIds,
  mobileIndex,
  goDeeperClicked,
  onHoverObject,
  onSelectObject,
  onClosePanel,
  onPrevMobile,
  onNextMobile,
  onGoDeeper,
}: DiscoveryOverlayProps) {
  const objects = SITE_COPY.discovery.objects;
  const activeHoverItem: ArtifactItem | undefined = objects.find(
    (o) => o.id === hoveredId
  );
  const mobileItem = objects[mobileIndex] ?? objects[0];
  const allFound = discoveredIds.length >= objects.length;

  // Touch swipe detection on phones
  const touchStartXRef = useRef<number | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (selectedId || touchStartXRef.current === null) return;
      const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
      const dx = endX - touchStartXRef.current;
      touchStartXRef.current = null;
      if (Math.abs(dx) < 42) return;
      if (dx < 0) onNextMobile();
      else onPrevMobile();
    },
    [onNextMobile, onPrevMobile, selectedId]
  );

  return (
    <section
      aria-label={SITE_COPY.discovery.label}
      onTouchStart={isSmall ? handleTouchStart : undefined}
      onTouchEnd={isSmall ? handleTouchEnd : undefined}
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 pb-6 pt-20 sm:px-8 sm:pb-8 lg:px-12 lg:pb-10"
    >
      {/* Top quiet gallery eyebrow */}
      <div className="flex flex-col items-center gap-2 text-center">
        <span
          className="type-label entrance-reveal"
          style={{ color: 'rgba(244, 239, 230, 0.72)' }}
        >
          {SITE_COPY.discovery.label}
        </span>

        {/* Hovered object title revealed softly in real HTML */}
        <div
          aria-live="polite"
          style={{
            minHeight: 24,
            opacity: !selectedId && activeHoverItem ? 1 : 0,
            transform:
              !selectedId && activeHoverItem
                ? 'translateY(0)'
                : 'translateY(6px)',
            transition:
              'opacity 280ms var(--ease-power3), transform 320ms var(--ease-power3)',
          }}
        >
          <span
            className="type-label"
            style={{ color: 'var(--color-ember)' }}
          >
            {activeHoverItem ? `${activeHoverItem.index} — ${activeHoverItem.title}` : ''}
          </span>
        </div>
      </div>

      {/* Bottom museum dock: counter, keyboard-accessible relic controls, and Go deeper CTA */}
      <div
        className="flex w-full flex-col items-center gap-4"
        style={{
          opacity: selectedId ? 0 : 1,
          pointerEvents: selectedId ? 'none' : 'auto',
          transition: 'opacity 320ms var(--ease-power3)',
        }}
      >
        {/* Top row: counter + Go deeper CTA */}
        <div className="flex w-full items-center justify-between gap-4">
          <span
            className="type-label whitespace-nowrap"
            style={{ color: 'var(--color-ink-light)' }}
            aria-live="polite"
          >
            {discoveredIds.length} / {objects.length} discovered
          </span>

          {allFound ? (
            <button
              type="button"
              className="btn-ember entrance-reveal"
              data-state={goDeeperClicked ? 'success' : 'idle'}
              onClick={onGoDeeper}
            >
              {goDeeperClicked ? (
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
                  <span>Go deeper</span>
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
          ) : (
            <span
              className="type-label hidden whitespace-nowrap sm:inline"
              style={{ color: 'rgba(244, 239, 230, 0.5)' }}
            >
              Select a relic to inspect
            </span>
          )}
        </div>

        {/* Mobile single-object Previous / Next controls (fits cleanly down to 360px with zero truncation) */}
        {isSmall ? (
          <div className="flex w-full items-center justify-between gap-2">
            <button
              type="button"
              className="btn-ghost shrink-0"
              style={{ width: 48, minWidth: 48, padding: 0 }}
              onClick={onPrevMobile}
              aria-label="Previous relic"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M11 4L6 9L11 14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              className="btn-ghost min-w-0 flex-1 whitespace-nowrap"
              onClick={() => onSelectObject(mobileItem.id)}
            >
              <span>{mobileItem.title}</span>
            </button>
            <button
              type="button"
              className="btn-ghost shrink-0"
              style={{ width: 48, minWidth: 48, padding: 0 }}
              onClick={onNextMobile}
              aria-label="Next relic"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M7 4L12 9L7 14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        ) : (
          /* Desktop single-row keyboard-accessible object index (Tab moves between relics, Enter opens) */
          <nav
            aria-label="Gallery relics"
            className="flex flex-wrap items-center justify-center gap-2 lg:flex-nowrap"
          >
            {objects.map((item) => {
              const found = discoveredIds.includes(item.id);
              const active = hoveredId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="btn-ghost whitespace-nowrap"
                  data-state={found ? 'success' : 'idle'}
                  onFocus={() => onHoverObject(item.id)}
                  onBlur={() => onHoverObject(null)}
                  onMouseEnter={() => onHoverObject(item.id)}
                  onMouseLeave={() => onHoverObject(null)}
                  onClick={() => onSelectObject(item.id)}
                  style={{
                    borderColor: active
                      ? 'var(--color-ember)'
                      : found
                      ? 'rgba(255, 138, 31, 0.55)'
                      : undefined,
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: 6,
                      height: 6,
                      borderRadius: '9999px',
                      backgroundColor: found
                        ? 'var(--color-ember)'
                        : 'rgba(244, 239, 230, 0.35)',
                    }}
                  />
                  <span>{item.title}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Tap-to-close backdrop shortcut on mobile when panel is open */}
      {selectedId && isSmall && (
        <button
          type="button"
          aria-label="Close story panel"
          onClick={onClosePanel}
          className="pointer-events-auto fixed inset-0 z-10 border-0 bg-transparent p-0"
        />
      )}
    </section>
  );
}
