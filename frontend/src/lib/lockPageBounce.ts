const DECIDE_DISTANCE = 8; // finger travel that makes a touch a drag rather than a tap
const MAX_HOLD_MS = 250; // held longer before moving: a FullCalendar long-press drag or select

/** Whether anything from the touched element up can still scroll the way the finger moves. */
function canScroll(target: Element, dx: number, dy: number) {
  const vertical = Math.abs(dy) >= Math.abs(dx);
  for (let el: Element | null = target; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    const overflow = vertical ? style.overflowY : style.overflowX;
    if (el !== document.scrollingElement && overflow !== 'auto' && overflow !== 'scroll') continue;
    const position = vertical ? el.scrollTop : el.scrollLeft;
    const room = vertical ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
    // Moving the finger up or left scrolls forward. One pixel of slack for fractional sizes.
    if ((vertical ? dy : dx) < 0 ? room - position > 1 : position > 1) return true;
  }
  return false;
}

/**
 * Stops iOS from dragging the whole page off the screen when there is nothing to scroll under the
 * finger. The app always fits the screen, but iOS still lets the page bounce, mostly when it is
 * opened from the home screen; `overscroll-behavior` alone does not cover pages that fit.
 */
export function lockPageBounce() {
  let start: { x: number; y: number; time: number } | null = null;
  let locked: boolean | null = null; // null until the first move shows the direction
  let dragged = false;

  const onTouchStart = (e: TouchEvent) => {
    // Leave pinches, and moving around a zoomed-in page, to the browser.
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
    const touch = e.touches[0];
    start =
      e.touches.length === 1 && !zoomed
        ? { x: touch.clientX, y: touch.clientY, time: Date.now() }
        : null;
    locked = null;
    dragged = false;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!start) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if (locked === null) {
      if (!dx && !dy) return;
      locked = !canScroll(e.target as Element, dx, dy);
    }
    if (!locked) return;
    if (e.cancelable) e.preventDefault();

    if (!dragged && Math.hypot(dx, dy) >= DECIDE_DISTANCE) {
      dragged = true;
      // With nothing scrolling, FullCalendar would take the drag for a long press and start
      // creating or moving an event. A scroll event is how it learns that it is not one.
      if (Date.now() - start.time <= MAX_HOLD_MS) document.dispatchEvent(new Event('scroll'));
    }
  };

  document.addEventListener('touchstart', onTouchStart, { passive: true });
  // iOS lets a page stop the bounce only from the first move on, so this cannot be passive.
  document.addEventListener('touchmove', onTouchMove, { passive: false });
}
