import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * "More options" for a form (ecosystem design principles, section 3; same pattern as
 * Bill Splitter's `useMoreOptions`): only required fields show by default; the optional ones sit
 * behind one toggle, and while it is off the values that will be saved are listed as a line of
 * read-only text. Tapping a value opens the options and focuses that field.
 */

const storageKey = (form: string) => `em.moreOptions.${form}`;

function readStored(form: string): boolean {
  try {
    return localStorage.getItem(storageKey(form)) === '1';
  } catch {
    return false;
  }
}

/** What to focus inside a field's wrapper: the picked radio, else the first control. */
const FOCUSABLE =
  '[aria-checked="true"], input:not([type="hidden"]):not(:disabled), select, textarea, button:not(:disabled)';

export function focusField(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const target = el.matches(FOCUSABLE) ? el : el.querySelector<HTMLElement>(FOCUSABLE);
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  (target ?? el).focus({ preventScroll: true });
}

/**
 * The toggle's state. `reset` is called each time the form opens: the toggle starts off when
 * creating, unless this browser last left it on for this form (a convenience only; no form data
 * is stored), and on when `startOpen` says the object being edited already has optional values,
 * so nothing the user entered is hidden.
 */
export function useMoreOptions(form: string) {
  const [open, setOpenState] = useState(() => readStored(form));
  // The field to focus once the options have rendered; `revealed` makes the effect run again
  // when the options were already open.
  const pendingFocus = useRef<string | null>(null);
  const [revealed, setRevealed] = useState(0);

  /** Flipped by the user: remembered for the next time this form opens. */
  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next);
      try {
        localStorage.setItem(storageKey(form), next ? '1' : '0');
      } catch {
        // Private mode or blocked storage: the toggle still works for this page.
      }
    },
    [form],
  );

  const reset = useCallback(
    (startOpen: boolean) => {
      pendingFocus.current = null;
      setOpenState(startOpen || readStored(form));
    },
    [form],
  );

  /** Opens the options (not remembered) and focuses the field with this id once it renders. */
  const reveal = useCallback((fieldId: string) => {
    pendingFocus.current = fieldId;
    setOpenState(true);
    setRevealed((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!open || !pendingFocus.current) return;
    focusField(pendingFocus.current);
    pendingFocus.current = null;
  }, [open, revealed]);

  return { open, setOpen, reset, reveal };
}
