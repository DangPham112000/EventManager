import type { ReactNode } from 'react';
import { Ban, Sparkles } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { IconGlyph } from './EventIcon';
import { EVENT_ICONS, EVENT_ICON_KEYS, NO_ICON, suggestEventIcon } from '@/lib/eventIcons';
import { cn } from '@/lib/utils';

interface IconPickerProps {
  value: string | null;
  suggested: ReturnType<typeof suggestEventIcon>;
  onChange: (icon: string | null) => void;
  /** Id of the radio group, so "More options" can focus it. */
  id?: string;
  /** Hide the "Icon" label when the surroundings already say what this is. */
  hideLabel?: boolean;
  disabled?: boolean;
}

/** Choose the icon shown before the title: suggested from the title (Auto), a specific one, or none. */
export function IconPicker({ value, suggested, onChange, id, hideLabel, disabled }: IconPickerProps) {
  const option = (key: string | null, label: string, content: ReactNode) => {
    const selected = value === key;
    return (
      <button
        key={key ?? 'auto'}
        type="button"
        role="radio"
        aria-checked={selected}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => onChange(key)}
        className={cn(
          'flex h-9 items-center justify-center gap-1 rounded-xl border text-xs transition-colors',
          selected
            ? 'glass-primary text-primary-foreground'
            : 'border-border text-foreground hover:bg-accent',
        )}
      >
        {content}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-1.5">
      {!hideLabel && <Label>Icon</Label>}
      <div
        id={id}
        className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1.5"
        role="radiogroup"
        aria-label="Event icon"
      >
        {option(
          null,
          suggested ? `Auto (${EVENT_ICONS[suggested].label})` : 'Auto (no icon suggested)',
          <>
            <Sparkles className="h-3.5 w-3.5" />
            {suggested && <IconGlyph icon={suggested} className="h-4 w-4" />}
          </>,
        )}
        {option(NO_ICON, 'No icon', <Ban className="h-4 w-4" />)}
        {EVENT_ICON_KEYS.map((key) => option(key, EVENT_ICONS[key].label, <IconGlyph icon={key} className="h-5 w-5" />))}
      </div>
      <p className="text-xs text-muted-foreground">{iconChoiceText(value, suggested)}</p>
    </div>
  );
}

/** Says what the icon choice means, e.g. "Auto: Run, guessed from the title." */
function iconChoiceText(value: string | null, suggested: ReturnType<typeof suggestEventIcon>): string {
  if (value === null) {
    return suggested
      ? `Auto: ${EVENT_ICONS[suggested].label}, guessed from the title.`
      : 'Auto: no icon fits the title yet.';
  }
  if (value === NO_ICON) return 'No icon.';
  return EVENT_ICONS[value as keyof typeof EVENT_ICONS]?.label ?? '';
}
