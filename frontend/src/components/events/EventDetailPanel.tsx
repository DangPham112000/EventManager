import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import type { GetEventData } from '@/graphql/types';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { GET_EVENT, GET_EVENTS } from '@/graphql/queries';
import { DELETE_EVENT } from '@/graphql/mutations';
import { useAppDispatch, useAppSelector } from '@/store';
import { setSelectedEventId, openEventModal } from '@/store/uiSlice';
import { AttendeeList, ParticipationControls } from './EventParticipation';
import { SplitCostsButton } from './SplitCostsButton';
import { InlineIconButton, InlineIconPicker, InlineText, InlineTime, SaveStatusText } from './InlineEdit';
import { LinkedText } from './LinkedText';
import { useEventUpdate } from '@/lib/useEventUpdate';
import { formatDuration, formatTimeRange } from '@/lib/formatEventTime';
import {
  MapPin,
  Clock,
  Calendar,
  Pencil,
  Trash2,
  Loader2,
  AlignLeft,
} from 'lucide-react';

/**
 * Event detail panel — slides from bottom on mobile, right on desktop.
 * Shows when an event is selected from the calendar.
 */
export function EventDetailPanel() {
  const dispatch = useAppDispatch();
  const selectedEventId = useAppSelector((s) => s.ui.selectedEventId);
  const isOpen = selectedEventId !== null;

  const { data, loading } = useQuery<GetEventData>(GET_EVENT, {
    variables: { id: selectedEventId },
    skip: !isOpen,
  });

  const [deleteEvent, { loading: deleting }] = useMutation(DELETE_EVENT, {
    refetchQueries: [{ query: GET_EVENTS }],
  });

  const event = data?.getEvent;
  const { save, status } = useEventUpdate(selectedEventId ?? '');
  const [iconPickerFor, setIconPickerFor] = useState<string | null>(null);
  const editable = Boolean(event?.isOwner);

  const handleEdit = () => {
    if (!selectedEventId) return;
    dispatch(setSelectedEventId(null));
    dispatch(openEventModal({ editingId: selectedEventId }));
  };

  const handleDelete = async () => {
    if (!selectedEventId) return;
    try {
      await deleteEvent({ variables: { id: selectedEventId } });
      dispatch(setSelectedEventId(null));
    } catch (err) {
      console.error('Failed to delete event:', err);
    }
  };

  const handleClose = () => {
    dispatch(setSelectedEventId(null));
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <SheetContent
        side="bottom"
        className="max-h-[70dvh] overflow-hidden rounded-t-3xl border-b-0 safe-bottom sm:max-h-[calc(100dvh-1.5rem)] sm:w-[380px] sm:rounded-3xl sm:border-b sm:data-[side=bottom]:inset-x-auto sm:data-[side=bottom]:right-3 sm:data-[side=bottom]:bottom-3 sm:data-[side=bottom]:left-auto"
      >
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : event ? (
          <>
            <SheetHeader className="shrink-0 px-4 pt-4 pb-2">
              {/* Color accent bar */}
              <div className="mb-2 h-1 w-12 rounded-full bg-primary" />
              {/* The owner edits the title and icon in place */}
              <SheetTitle className="flex items-start text-left text-lg leading-snug wrap-anywhere">
                <InlineIconButton
                  event={event}
                  editable={editable}
                  open={iconPickerFor === event.id}
                  onOpenChange={(open) => setIconPickerFor(open ? event.id : null)}
                  className="mr-2 h-5 w-5 shrink-0 translate-y-[0.2em] text-primary"
                />
                <InlineText
                  value={event.title}
                  label="Title"
                  required
                  editable={editable}
                  onSave={(title) => save({ title })}
                  inputClassName="text-base font-medium"
                >
                  <span className="min-w-0">{event.title}</span>
                </InlineText>
              </SheetTitle>
              {editable && iconPickerFor === event.id && (
                <InlineIconPicker
                  event={event}
                  onSave={(icon) => save({ icon })}
                  onClose={() => setIconPickerFor(null)}
                />
              )}
              <div className="flex flex-wrap items-center gap-2">
                {event.participation && (
                  <Badge
                    variant={event.participation === 'INTERESTED' ? 'outline' : 'default'}
                    className={event.participation === 'INTERESTED' ? 'w-fit border-dashed' : 'w-fit'}
                  >
                    {event.participation === 'INTERESTED' ? 'Just interested' : 'Joined'}
                  </Badge>
                )}
                <SaveStatusText status={status} />
              </div>
            </SheetHeader>

            {/* Body scrolls on its own so a long description never pushes the header away */}
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-4">
              {/* Time */}
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <InlineTime event={event} editable={editable} onSave={save}>
                  <div>
                    {formatTimeRange(event.startTime, event.endTime).map((line) => (
                      <p key={line} className="text-sm text-foreground">
                        {line}
                      </p>
                    ))}
                    <p className="text-xs text-muted-foreground">
                      {formatDuration(event.startTime, event.endTime)}
                    </p>
                  </div>
                </InlineTime>
              </div>

              {/* Location */}
              {(event.location || editable) && (
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <InlineText
                    value={event.location ?? ''}
                    label="Location"
                    placeholder="Add location"
                    editable={editable}
                    onSave={(location) => save({ location })}
                  >
                    {event.location ? (
                      <p className="min-w-0 flex-1 text-sm text-foreground wrap-anywhere">
                        <LinkedText text={event.location} />
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground/70">Add location</p>
                    )}
                  </InlineText>
                </div>
              )}

              {/* Description */}
              {(event.description || editable) && (
                <div className="flex items-start gap-3">
                  <AlignLeft className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <InlineText
                    value={event.description ?? ''}
                    label="Description"
                    placeholder="Add description"
                    multiline
                    editable={editable}
                    onSave={(description) => save({ description })}
                  >
                    {event.description ? (
                      <p className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere text-sm text-muted-foreground">
                        <LinkedText text={event.description} />
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground/70">Add description</p>
                    )}
                  </InlineText>
                </div>
              )}

              {/* Creator */}
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Created by {event.creator.name}
                </p>
              </div>

              <AttendeeList event={event} />

              <Separator className="my-1" />

              <ParticipationControls event={event} onLeft={handleClose} />

              <SplitCostsButton event={event} />

              {/* Secondary actions for the creator: the values above edit in place;
                  the form is only a fallback for changing everything at once. */}
              {event.isOwner && (
                <>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      className="flex-1 gap-2 text-muted-foreground touch-target"
                      onClick={handleEdit}
                    >
                      <Pencil className="h-4 w-4" />
                      Edit all
                    </Button>
                    <Button
                      variant="ghost"
                      className="flex-1 gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive touch-target"
                      onClick={handleDelete}
                      disabled={deleting}
                    >
                      {deleting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      Delete
                    </Button>
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
            Event not found
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
