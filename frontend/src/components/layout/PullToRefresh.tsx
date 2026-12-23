import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, Loader2 } from 'lucide-react';
import { refreshApp } from '@/lib/refreshApp';
import { cn } from '@/lib/utils';

// The indicator follows the finger at half speed, so a refresh takes a deliberate pull.
const RESISTANCE = 0.5;
const TRIGGER_DISTANCE = 64; // indicator travel that triggers a refresh on release
const MAX_DISTANCE = 96;
const DECIDE_DISTANCE = 8; // finger travel before the gesture counts as a pull or not
const MAX_HOLD_MS = 250; // held longer before moving: a FullCalendar long-press drag or select
const MIN_SPIN_MS = 500; // a fast refresh still shows that something happened
const FAILED_MS = 3000;

type Phase = 'idle' | 'pulling' | 'ready' | 'refreshing' | 'failed';

/** Whether everything between the touched element and the root is scrolled to its top. */
function isAtTop(target: Element, root: Element) {
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
    if (el === root) break;
  }
  return true;
}

/**
 * Pull down to refresh, by touch only. The page itself never scrolls (each view scrolls inside
 * its pane) and overscroll is off, so browsers do not offer their own.
 *
 * Sheets and dialogs are portaled to the body, outside this element, so pulling inside one does
 * nothing here.
 */
export function PullToRefresh({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('idle');

  useEffect(() => {
    const root = rootRef.current;
    const indicator = indicatorRef.current;
    if (!root || !indicator) return;

    let start: { x: number; y: number; time: number } | null = null;
    let pulling = false;
    let distance = 0;
    let busy = false;
    let failedTimer: number | undefined;

    // Written straight to the element: rendering on every touchmove would be wasteful.
    const moveTo = (value: number, animate: boolean) => {
      distance = value;
      indicator.style.transition = animate ? 'transform 0.2s ease-out, opacity 0.2s ease-out' : 'none';
      indicator.style.transform = `translateY(${value}px)`;
      indicator.style.opacity = String(Math.min(value / (TRIGGER_DISTANCE / 2), 1));
      indicator.style.setProperty('--pull-turn', `${Math.min(value / TRIGGER_DISTANCE, 1) * 180}deg`);
    };

    const hide = () => {
      moveTo(0, true);
      setPhase('idle');
    };

    const refresh = async () => {
      busy = true;
      setPhase('refreshing');
      moveTo(TRIGGER_DISTANCE, true);
      try {
        await Promise.all([
          refreshApp(),
          new Promise((resolve) => setTimeout(resolve, MIN_SPIN_MS)),
        ]);
        hide();
      } catch {
        setPhase('failed');
        failedTimer = window.setTimeout(hide, FAILED_MS);
      } finally {
        busy = false;
      }
    };

    const cancel = () => {
      start = null;
      if (pulling) {
        pulling = false;
        hide();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        cancel();
        return;
      }
      const target = e.target as Element;
      if (busy || target.closest('input, textarea') || !isAtTop(target, root)) return;
      const touch = e.touches[0];
      start = { x: touch.clientX, y: touch.clientY, time: Date.now() };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!start) return;
      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (!pulling) {
        const down = dy > 0 && dy > Math.abs(dx);
        // iOS lets a page take over the gesture only from its first move, or the pane bounces.
        if (down && e.cancelable) e.preventDefault();
        if (Math.hypot(dx, dy) < DECIDE_DISTANCE) return;
        if (!down || Date.now() - start.time > MAX_HOLD_MS) {
          start = null;
          return;
        }
        pulling = true;
        window.clearTimeout(failedTimer);
        // Nothing really scrolls during a pull, so FullCalendar would take it for a long press and
        // start creating or moving an event. A scroll event is how it learns that it is not one.
        root.dispatchEvent(new Event('scroll'));
      }

      if (e.cancelable) e.preventDefault();
      moveTo(Math.min(Math.max(dy, 0) * RESISTANCE, MAX_DISTANCE), false);
      setPhase(distance >= TRIGGER_DISTANCE ? 'ready' : 'pulling');
    };

    const onTouchEnd = () => {
      if (pulling && distance >= TRIGGER_DISTANCE) {
        start = null;
        pulling = false;
        void refresh();
      } else {
        cancel();
      }
    };

    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchmove', onTouchMove, { passive: false });
    root.addEventListener('touchend', onTouchEnd, { passive: true });
    root.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      window.clearTimeout(failedTimer);
      root.removeEventListener('touchstart', onTouchStart);
      root.removeEventListener('touchmove', onTouchMove);
      root.removeEventListener('touchend', onTouchEnd);
      root.removeEventListener('touchcancel', cancel);
    };
  }, []);

  return (
    <div ref={rootRef}>
      {children}
      <div
        ref={indicatorRef}
        role="status"
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+0.5rem)] z-40 flex justify-center opacity-0"
      >
        <div
          className={cn(
            'glass-strong flex h-10 min-w-10 items-center justify-center rounded-full',
            phase === 'pulling' ? 'text-muted-foreground' : 'text-primary',
          )}
        >
          {phase === 'failed' ? (
            <span className="px-4 text-sm text-foreground">
              Couldn't refresh. Check your connection.
            </span>
          ) : phase === 'refreshing' ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="sr-only">Refreshing</span>
            </>
          ) : (
            <ArrowDown className="h-5 w-5 rotate-(--pull-turn)" />
          )}
        </div>
      </div>
    </div>
  );
}
