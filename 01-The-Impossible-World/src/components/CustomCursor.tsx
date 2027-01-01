import { useEffect, useRef, useState } from 'react';
import { useHasFinePointer, usePrefersReducedMotion } from '../utils/hooks';

interface CustomCursorProps {
  forceHover?: boolean;
  darkInk?: boolean;
}

export function CustomCursor({
  forceHover = false,
  darkInk = false,
}: CustomCursorProps) {
  const hasFinePointer = useHasFinePointer();
  const reducedMotion = usePrefersReducedMotion();
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pressing, setPressing] = useState(false);

  useEffect(() => {
    if (!hasFinePointer) {
      document.documentElement.classList.remove('has-custom-cursor');
      return;
    }

    document.documentElement.classList.add('has-custom-cursor');

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const current = { x: target.x, y: target.y };
    let rafId = 0;

    const isInteractiveTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof Element)) return false;
      return Boolean(
        el.closest('a, button, [role="button"], [data-interactive="true"]')
      );
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      target.x = event.clientX;
      target.y = event.clientY;
      setVisible(true);
      setHovering(isInteractiveTarget(event.target));

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%)`;
      }
      if (reducedMotion && ringRef.current) {
        ringRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%)`;
      }
    };

    const onDown = () => setPressing(true);
    const onUp = () => setPressing(false);
    const onLeave = () => setVisible(false);
    const onEnter = () => setVisible(true);

    const tick = () => {
      if (!reducedMotion) {
        current.x += (target.x - current.x) * 0.14;
        current.y += (target.y - current.y) * 0.14;
        if (ringRef.current) {
          ringRef.current.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) translate(-50%, -50%)`;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      document.documentElement.classList.remove('has-custom-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
      window.cancelAnimationFrame(rafId);
    };
  }, [hasFinePointer, reducedMotion]);

  if (!hasFinePointer) return null;

  const isActive = hovering || forceHover;
  const ringSize = pressing ? 28 : isActive ? 56 : 32;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      style={{ opacity: visible ? 1 : 0, transition: 'opacity 300ms ease' }}
    >
      <div
        ref={ringRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: ringSize,
          height: ringSize,
          borderRadius: '9999px',
          border: isActive
            ? '1.5px solid var(--color-ember)'
            : darkInk
            ? '1px solid rgba(21, 26, 54, 0.56)'
            : '1px solid rgba(244, 239, 230, 0.56)',
          backgroundColor: isActive ? 'rgba(255, 138, 31, 0.08)' : 'transparent',
          boxShadow: isActive ? '0 0 24px rgba(255, 138, 31, 0.3)' : 'none',
          transition:
            'width 260ms var(--ease-power3), height 260ms var(--ease-power3), border-color 220ms var(--ease-power3), background-color 220ms var(--ease-power3), box-shadow 260ms var(--ease-expo)',
          willChange: 'transform',
        }}
      />
      <div
        ref={dotRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: 4,
          height: 4,
          borderRadius: '9999px',
          backgroundColor: isActive
            ? 'var(--color-ember)'
            : darkInk
            ? 'var(--color-ink-dark)'
            : 'var(--color-ink-light)',
          transition: 'background-color 200ms ease',
          willChange: 'transform',
        }}
      />
    </div>
  );
}
