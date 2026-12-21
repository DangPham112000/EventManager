import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import type { GetEventData } from '@/graphql/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CREATE_EVENT, UPDATE_EVENT } from '@/graphql/mutations';
import { GET_EVENTS, GET_EVENT } from '@/graphql/queries';
import { useAppDispatch, useAppSelector } from '@/store';
import { closeEventModal } from '@/store/uiSlice';
import { Loader2 } from 'lucide-react';
import type { Participation } from '@/graphql/types';
import { IconGlyph } from './EventIcon';
import { IconPicker } from './IconPicker';
import { MoreOptionsToggle, type DefaultItem } from '@/components/MoreOptions';
import { EVENT_ICONS, NO_ICON, suggestEventIcon, type EventIconKey } from '@/lib/eventIcons';
import { formatEndTime, toDatetimeLocal } from '@/lib/formatEventTime';
import { useMoreOptions } from '@/lib/moreOptions';
import { useVisualViewport } from '@/lib/useVisualViewport';

/** A new event lasts this long unless the user picks an end time (same as MCP `create_event`). */
const DEFAULT_DURATION_MS = 60 * 60 * 1000;

/** `YYYY-MM-DDTHH:mm` one hour after a datetime-local value. */
function defaultEndFor(start: string): string {
  if (!start) return '';
  return toDatetimeLocal(new Date(new Date(start).getTime() + DEFAULT_DURATION_MS).toISOString());
}

/** Start of a new event: the next full hour, on the day selected in the calendar. */
function defaultStartOn(selectedDate: string): string {
  const d = new Date(selectedDate);
  d.setHours(new Date().getHours() + 1, 0, 0, 0);
  return toDatetimeLocal(d.toISOString());
}

interface FormData {
  title: string;
  description: string;
  startTime: string;
  /** Picked end time, or null for one hour after the start. */
  endTime: string | null;
  location: string;
  participation: Participation;
  /** Icon key, NO_ICON, or null to use the icon suggested from the title. */
  icon: string | null;
}

type FieldErrors = Partial<Record<keyof FormData, string>>;

const EMPTY_FORM: Omit<FormData, 'startTime'> = {
  title: '',
  description: '',
  endTime: null,
  location: '',
  participation: 'JOINED',
  icon: null,
};

/** Ids of the optional fields, so the line of defaults can open and focus them. */
const FIELD = {
  end: 'event-end',
  icon: 'event-icon',
  type: 'event-type',
  location: 'event-location',
  description: 'event-description',
} as const;

/** Whether an event being edited has optional values, so "More options" opens with it. */
function hasOptionalValues(form: FormData): boolean {
  return (
    form.endTime !== null ||
    form.icon !== null ||
    form.participation !== 'JOINED' ||
    form.location.trim() !== '' ||
    form.description.trim() !== ''
  );
}

/**
 * Event create/edit modal (ecosystem design principles, section 3).
 * Only Title and Start show by default; End, Icon, Type, Location and Description sit behind
 * "More options", and while it is off the values that will be saved are listed under the switch.
 * Most edits happen in place on the event panel; this form is the "edit everything" fallback.
 * Full-screen style on mobile via max-w override.
 */
export function EventModal() {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((s) => s.ui.isEventModalOpen);
  const editingId = useAppSelector((s) => s.ui.editingEventId);
  const selectedDate = useAppSelector((s) => s.ui.selectedDate);
  const isEditing = editingId !== null;
  // Follow the visible area so the on-screen keyboard cannot cover the form.
  const viewport = useVisualViewport(isOpen);

  const [form, setForm] = useState<FormData>(() => ({
    ...EMPTY_FORM,
    startTime: defaultStartOn(selectedDate),
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const options = useMoreOptions('event');
  const { reset: resetOptions, reveal } = options;

  // Fetch event data when editing
  const { data: eventData } = useQuery<GetEventData>(GET_EVENT, {
    variables: { id: editingId },
    skip: !isEditing,
  });

  // Pre-fill form when editing or when selected date changes (for create)
  // TODO: derive the initial form from props/query data instead of syncing it here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (isEditing && eventData?.getEvent) {
      const evt = eventData.getEvent;
      const startTime = toDatetimeLocal(evt.startTime);
      const endTime = toDatetimeLocal(evt.endTime);
      const next: FormData = {
        title: evt.title,
        description: evt.description || '',
        startTime,
        // An end exactly one hour later is the default, so it is not a value the user set.
        endTime: endTime === defaultEndFor(startTime) ? null : endTime,
        location: evt.location || '',
        participation: evt.participation ?? 'JOINED',
        icon: evt.icon ?? null,
      };
      setForm(next);
      resetOptions(hasOptionalValues(next));
    } else if (!isEditing && isOpen) {
      setForm({ ...EMPTY_FORM, startTime: defaultStartOn(selectedDate) });
      resetOptions(false);
    }
    setErrors({});
  }, [isEditing, eventData, isOpen, selectedDate, resetOptions]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const [createEvent, { loading: creating }] = useMutation(CREATE_EVENT, {
    refetchQueries: [{ query: GET_EVENTS }],
  });

  const [updateEvent, { loading: updating }] = useMutation(UPDATE_EVENT, {
    refetchQueries: [{ query: GET_EVENTS }],
  });

  const loading = creating || updating;
  const endTime = form.endTime ?? defaultEndFor(form.startTime);

  const validate = (): boolean => {
    const newErrors: FieldErrors = {};
    if (!form.title.trim()) newErrors.title = 'Title is required';
    if (!form.startTime) newErrors.startTime = 'Start time is required';
    if (form.endTime === '') newErrors.endTime = 'End time is required';
    else if (form.startTime && new Date(form.startTime) >= new Date(endTime)) {
      newErrors.endTime = 'End time must be after start time';
    }
    setErrors(newErrors);
    // An error in a hidden field opens the options and focuses it.
    if (newErrors.endTime && !newErrors.title && !newErrors.startTime) reveal(FIELD.end);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    const input = {
      title: form.title.trim(),
      startTime: new Date(form.startTime).toISOString(),
      endTime: new Date(endTime).toISOString(),
      participation: form.participation,
    };

    try {
      if (isEditing) {
        // Empty strings clear a description or location; null clears a picked icon.
        await updateEvent({
          variables: {
            id: editingId,
            input: {
              ...input,
              description: form.description.trim(),
              location: form.location.trim(),
              icon: form.icon,
            },
          },
        });
      } else {
        await createEvent({
          variables: {
            input: {
              ...input,
              description: form.description.trim() || undefined,
              location: form.location.trim() || undefined,
              icon: form.icon ?? undefined,
            },
          },
        });
      }
      dispatch(closeEventModal());
    } catch (err) {
      console.error('Failed to save event:', err);
    }
  };

  const updateField = <K extends keyof FormData>(field: K, value: FormData[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // What will be saved while "More options" is off. Defaults that save nothing (no location,
  // no description, an Auto icon that fits nothing) are left out.
  const suggested = suggestEventIcon(form);
  const defaults: DefaultItem[] = [
    {
      key: 'end',
      field: FIELD.end,
      hint: 'Change end time',
      label: form.endTime === null ? 'ends 1 hour later' : formatEndTime(form.startTime, endTime),
    },
  ];
  const iconKey: EventIconKey | null =
    form.icon === null ? suggested : form.icon === NO_ICON ? null : (form.icon as EventIconKey);
  if (iconKey && EVENT_ICONS[iconKey]) {
    defaults.push({
      key: 'icon',
      field: FIELD.icon,
      hint: 'Change icon',
      label: (
        <>
          <IconGlyph icon={iconKey} className="mr-1 h-3.5 w-3.5 align-[-0.15em]" />
          {EVENT_ICONS[iconKey].label} icon{form.icon === null && ' (auto)'}
        </>
      ),
    });
  } else if (form.icon === NO_ICON) {
    defaults.push({ key: 'icon', field: FIELD.icon, hint: 'Change icon', label: 'no icon' });
  }
  defaults.push({
    key: 'type',
    field: FIELD.type,
    hint: 'Change type',
    label: form.participation === 'INTERESTED' ? 'just interested' : 'joined',
  });
  if (form.location.trim()) {
    defaults.push({ key: 'location', field: FIELD.location, hint: 'Change location', label: `at ${form.location.trim()}` });
  }
  if (form.description.trim()) {
    defaults.push({ key: 'description', field: FIELD.description, hint: 'Change description', label: 'with description' });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) dispatch(closeEventModal());
      }}
    >
      {/* Cap the dialog at the visible viewport (dvh tracks iOS Safari's
          toolbars) and scroll only the fields, so the header and the save
          button stay reachable on short phone screens. */}
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-md"
        style={
          viewport
            ? {
                top: viewport.offsetTop + viewport.height / 2,
                maxHeight: viewport.height - 32,
              }
            : undefined
        }
      >
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Event' : 'New Event'}</DialogTitle>
        </DialogHeader>

        <form
          id="event-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
          className="-mx-4 flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-2"
        >
          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-title">Title</Label>
            <Input
              id="event-title"
              placeholder="Event title"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              className={errors.title ? 'border-destructive' : ''}
              autoFocus
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title}</p>
            )}
          </div>

          {/* Start Time */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-start">Start</Label>
            <Input
              id="event-start"
              type="datetime-local"
              value={form.startTime}
              onChange={(e) => updateField('startTime', e.target.value)}
              className={errors.startTime ? 'border-destructive' : ''}
            />
            {errors.startTime && (
              <p className="text-xs text-destructive">{errors.startTime}</p>
            )}
          </div>

          <MoreOptionsToggle
            open={options.open}
            onOpenChange={options.setOpen}
            items={defaults}
            onPick={reveal}
          />

          {options.open && (
            <div className="flex flex-col gap-4">
              {/* End Time: follows the start (one hour later) until the user picks one */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={FIELD.end}>End</Label>
                <Input
                  id={FIELD.end}
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => updateField('endTime', e.target.value)}
                  className={errors.endTime ? 'border-destructive' : ''}
                />
                {errors.endTime ? (
                  <p className="text-xs text-destructive">{errors.endTime}</p>
                ) : (
                  form.endTime === null && (
                    <p className="text-xs text-muted-foreground">One hour after the start.</p>
                  )
                )}
              </div>

              {/* Icon */}
              <IconPicker
                id={FIELD.icon}
                value={form.icon}
                suggested={suggested}
                onChange={(icon) => updateField('icon', icon)}
              />

              {/* Participation */}
              <div className="flex flex-col gap-1.5">
                <Label>Type</Label>
                <div id={FIELD.type} className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Event type">
                  {(
                    [
                      ['JOINED', 'Joined'],
                      ['INTERESTED', 'Just interested'],
                    ] as const
                  ).map(([value, label]) => (
                    <Button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={form.participation === value}
                      variant={form.participation === value ? 'default' : 'outline'}
                      onClick={() => updateField('participation', value)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                {form.participation === 'INTERESTED' && (
                  <p className="text-xs text-muted-foreground">
                    Interested events are not counted when checking for schedule conflicts.
                  </p>
                )}
              </div>

              {/* Location */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={FIELD.location}>Location</Label>
                <Input
                  id={FIELD.location}
                  placeholder="Add location (optional)"
                  value={form.location}
                  onChange={(e) => updateField('location', e.target.value)}
                />
              </div>

              {/* Description */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={FIELD.description}>Description</Label>
                <Textarea
                  id={FIELD.description}
                  placeholder="Add description (optional)"
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          )}
        </form>

        <DialogFooter>
          <Button type="submit" form="event-form" disabled={loading} className="w-full sm:w-auto">
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? 'Save Changes' : 'Create Event'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
