import { useEffect, useRef } from 'react';
import type { ArtifactItem } from '../data/content';

interface StoryPanelProps {
  artifact: ArtifactItem | null;
  onClose: () => void;
}

export function StoryPanel({ artifact, onClose }: StoryPanelProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!artifact) return;
    // Focus Close button cleanly for keyboard navigation when panel opens
    const timer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 60);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [artifact, onClose]);

  if (!artifact) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="story-panel-title"
      className="pointer-events-auto fixed inset-x-4 bottom-6 z-30 flex justify-center md:inset-x-auto md:right-12 md:top-1/2 md:bottom-auto md:-translate-y-1/2"
    >
      <div
        className="glass-panel entrance-reveal relative flex w-full max-w-[440px] flex-col gap-6 rounded-2xl p-6 sm:p-8"
        style={{
          animationDuration: '480ms',
        }}
      >
        <div className="flex items-center justify-between gap-4">
          <span
            className="type-label"
            style={{ color: 'var(--color-ember)' }}
          >
            {artifact.index} / 05
          </span>
          <span
            className="type-label"
            style={{ color: 'rgba(244, 239, 230, 0.56)' }}
          >
            Relic
          </span>
        </div>

        <div className="flex flex-col gap-4">
          <h2
            id="story-panel-title"
            className="type-headline m-0"
            style={{
              fontSize: '48px',
              lineHeight: 1.02,
            }}
          >
            {artifact.title}
          </h2>
          <p
            className="type-body m-0"
            style={{ color: 'rgba(244, 239, 230, 0.88)' }}
          >
            {artifact.story}
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 pt-2">
          <button
            ref={closeBtnRef}
            type="button"
            className="btn-ghost"
            onClick={onClose}
          >
            <span>Close</span>
          </button>
          <span
            className="type-label hidden sm:inline"
            style={{ color: 'rgba(244, 239, 230, 0.48)' }}
          >
            Esc
          </span>
        </div>
      </div>
    </aside>
  );
}
