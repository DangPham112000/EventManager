import { useRef, useState, type ReactNode } from 'react';
import { Check, Loader2, SmilePlus } from 'lucide-react';
import type { Event } from '@/graphql/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { EventIcon } from './EventIcon';
import { IconPicker } from './IconPicker';
import { suggestEventIcon } from '@/lib/eventIcons';
import { toDatetimeLocal } from '@/lib/formatEventTime';
import { cn } from '@/lib/utils';
import type { SaveStatus } from '@/lib/useEventUpdate';

/**
 * Edit an event in place (ecosystem design principles, section 2): the owner clicks a value to
 * change it right there; Enter or leaving the field saves, Escape cancels, and a quiet
 * "Saved" or an inline error replaces any dialog.
 */

/** The quiet line that says whether the last in-place edit was saved. */
export function SaveStatusText({ status, className }: { status: SaveStatus; className?: string }) {
  if (status === 'idle') return null;
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1 text-xs',
        status === 'error' ? 'text-destructive' : 'text-muted-foreground',
        className,
      )}
    >
      {status === 'saving' && (
        <>
          <Loader2 className="h-3 w-3 animate-spin" /> Saving…
        </>
      )}
      {status === 'saved' && (
        <>
          <Check className="h-3 w-3" /> Saved
        </>
      )}
      {status === 'error' && "Couldn't save. Try again."}
    </span>
  );
}

const editableClass =
  'w-full cursor-text rounded-lg text-left transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none -mx-1.5 -my-0.5 px-1.5 py-0.5';

interface InlineTextProps {
  value: string;
  /** Name of the value, for screen readers and errors ("Title", "Location"). */
  label: string;
  editable: boolean;
  onSave: (value: string) => Promise<boolean>;
  multiline?: boolean;
  /** An empty value is refused instead of saved. */
  required?: boolean;
  placeholder?: string;
  inputClassName?: string;
  /** What is shown when not editing. */
  children: ReactNode;
}

/** A text value that turns into an input when its owner clicks it. Links in it still open. */
export function InlineText({
  value,
  label,
  editable,
  onSave,
  multiline,
  required,
  placeholder,
  inputClassName,
  children,
}: InlineTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  // Set while a save runs or after Escape, so the blur that follows does not save again.
  const settled = useRef(false);

  if (!editable) return <>{children}</>;

  const begin = () => {
    setDraft(value);
    setError(null);
    settled.current = false;
    setEditing(true);
  };

  const cancel = () => {
    settled.current = true;
    setEditing(false);
  };

  const commit = async () => {
    if (settled.current) return;
    const next = draft.trim();
    if (required && !next) {
      setError(`${label} can't be empty.`);
      return;
    }
    if (next === value.trim()) {
      cancel();
      return;
    }
    settled.current = true;
    if (await onSave(next)) {
      setEditing(false);
    } else {
      settled.current = false;
      setError("Couldn't save. Try again.");
    }
  };

  if (!editing) {
    return (
      // The button lies over the value instead of around it, because a link can't work inside a button.
      <div className="relative -mx-1.5 -my-0.5 w-full rounded-lg px-1.5 py-0.5 text-left transition-colors hover:bg-accent/60">
        {children}
        <button
          type="button"
          onClick={begin}
          aria-label={`Edit ${label.toLowerCase()}`}
          className="absolute inset-0 cursor-text rounded-lg focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
      </div>
    );
  }

  const shared = {
    value: draft,
    autoFocus: true,
    'aria-label': label,
    'aria-invalid': error ? true : undefined,
    placeholder,
    onBlur: () => void commit(),
    className: cn(error && 'border-destructive', inputClassName),
  };

  return (
    <div className="flex w-full flex-col gap-1">
      {multiline ? (
        <Textarea
          {...shared}
          rows={4}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void commit();
            }
          }}
        />
      ) : (
        <Input
          {...shared}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            } else if (e.key === 'Enter') {
              e.preventDefault();
              void commit();
            }
          }}
        />
      )}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {multiline ? 'Saves when you leave the field (Ctrl+Enter). Esc cancels.' : 'Enter saves, Esc cancels.'}
        </p>
      )}
    </div>
  );
}

interface InlineTimeProps {
  event: Pick<Event, 'startTime' | 'endTime'>;
  editable: boolean;
  onSave: (changes: { startTime: string; endTime: string }) => Promise<boolean>;
  children: ReactNode;
}

/** The start and end of an event, edited together in place. Moving the start keeps the length. */
export function InlineTime({ event, editable, onSave, children }: InlineTimeProps) {
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState<string | null>(null);
  const settled = useRef(false);

  if (!editable) return <>{children}</>;

  const begin = () => {
    setStart(toDatetimeLocal(event.startTime));
    setEnd(toDatetimeLocal(event.endTime));
    setError(null);
    settled.current = false;
    setEditing(true);
  };

  const cancel = () => {
    settled.current = true;
    setEditing(false);
  };

  const changeStart = (next: string) => {
    // Keep the event's length when its start moves.
    if (start && end && next) {
      const length = new Date(end).getTime() - new Date(start).getTime();
      setEnd(toDatetimeLocal(new Date(new Date(next).getTime() + length).toISOString()));
    }
    setStart(next);
    setError(null);
  };

  const commit = async () => {
    if (settled.current) return;
    if (!start || !end) {
      setError('Pick a start and an end.');
      return;
    }
    if (new Date(end) <= new Date(start)) {
      setError('The end must be after the start.');
      return;
    }
    const startTime = new Date(start).toISOString();
    const endTime = new Date(end).toISOString();
    if (startTime === new Date(event.startTime).toISOString() && endTime === new Date(event.endTime).toISOString()) {
      cancel();
      return;
    }
    settled.current = true;
    if (await onSave({ startTime, endTime })) {
      setEditing(false);
    } else {
      settled.current = false;
      setError("Couldn't save. Try again.");
    }
  };

  if (!editing) {
    return (
      <button type="button" onClick={begin} aria-label="Edit time" className={editableClass}>
        {children}
      </button>
    );
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void commit();
    }
  };

  return (
    <div
      className="flex w-full flex-col gap-2"
      // Saves when focus leaves both fields and the buttons, like the text fields.
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) void commit();
      }}
    >
      <div className="grid gap-2 sm:grid-cols-1">
        <div className="flex flex-col gap-1">
          <Label htmlFor="inline-start" className="text-xs text-muted-foreground">
            Start
          </Label>
          <Input
            id="inline-start"
            type="datetime-local"
            value={start}
            autoFocus
            onChange={(e) => changeStart(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="inline-end" className="text-xs text-muted-foreground">
            End
          </Label>
          <Input
            id="inline-end"
            type="datetime-local"
            value={end}
            onChange={(e) => {
              setEnd(e.target.value);
              setError(null);
            }}
            onKeyDown={onKeyDown}
            className={error ? 'border-destructive' : undefined}
          />
        </div>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={() => void commit()}>
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={cancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

interface InlineIconProps {
  event: Pick<Event, 'icon' | 'title' | 'location' | 'description'>;
  editable: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

/** The icon before the title; its owner clicks it to open the icon picker. */
export function InlineIconButton({ event, editable, open, onOpenChange, className }: InlineIconProps) {
  if (!editable) return <EventIcon event={event} className={className} />;
  return (
    <button
      type="button"
      onClick={() => onOpenChange(!open)}
      aria-expanded={open}
      aria-label="Change icon"
      title="Change icon"
      className="mr-2 inline-flex rounded-md align-[-0.2em] transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
    >
      <EventIcon event={event} className={cn(className, 'mr-0')} />
      {/* Without an icon the owner still needs something to click. */}
      {!hasIcon(event) && <SmilePlus className={cn(className, 'mr-0 opacity-50')} />}
    </button>
  );
}

function hasIcon(event: InlineIconProps['event']): boolean {
  if (event.icon === 'none') return false;
  return Boolean(event.icon) || suggestEventIcon(event) !== null;
}

/** The icon picker shown under the title while editing the icon; a pick saves at once. */
export function InlineIconPicker({
  event,
  onSave,
  onClose,
}: {
  event: InlineIconProps['event'];
  onSave: (icon: string | null) => Promise<boolean>;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  return (
    <div
      className="flex flex-col gap-1.5"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <IconPicker
        hideLabel
        value={event.icon ?? null}
        suggested={suggestEventIcon(event)}
        disabled={saving}
        onChange={async (icon) => {
          setSaving(true);
          const ok = await onSave(icon);
          setSaving(false);
          if (ok) onClose();
        }}
      />
    </div>
  );
}
