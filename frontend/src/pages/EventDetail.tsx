import { useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client/react';
import type { GetEventData } from '@/graphql/types';
import { GET_EVENT, GET_EVENTS } from '@/graphql/queries';
import { DELETE_EVENT } from '@/graphql/mutations';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAppDispatch } from '@/store';
import { openEventModal } from '@/store/uiSlice';
import { AttendeeList, ParticipationControls } from '@/components/events/EventParticipation';
import {
  InlineIconButton,
  InlineIconPicker,
  InlineText,
  InlineTime,
  SaveStatusText,
} from '@/components/events/InlineEdit';
import { LinkedText } from '@/components/events/LinkedText';
import { useEventUpdate } from '@/lib/useEventUpdate';
import { SplitCostsButton } from '@/components/events/SplitCostsButton';
import {
  ArrowLeft,
  MapPin,
  Clock,
  AlignLeft,
  Pencil,
  Trash2,
  Loader2,
} from 'lucide-react';

/**
 * Full-page event detail view at /events/:id
 */
export function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  // Set when the page was opened from a share link, so the user can see and join the event.
  const shareToken = useSearchParams()[0].get('share');

  const { data, loading, error } = useQuery<GetEventData>(GET_EVENT, {
    variables: { id, shareToken },
    skip: !id,
  });

  const [deleteEvent, { loading: deleting }] = useMutation(DELETE_EVENT, {
    refetchQueries: [{ query: GET_EVENTS }],
  });
  const { save, status } = useEventUpdate(id ?? '');
  const [iconPickerOpen, setIconPickerOpen] = useState(false);

  // Only the first load: a refresh keeps the current content on screen
  if (loading && !data) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data?.getEvent) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6">
        <p className="text-sm text-muted-foreground">Event not found</p>
        <Button variant="outline" onClick={() => navigate('/')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Calendar
        </Button>
      </div>
    );
  }

  const event = data.getEvent;
  const editable = event.isOwner;
  const startDate = new Date(event.startTime);
  const endDate = new Date(event.endTime);

  const dateStr = startDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const timeStr = `${startDate.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })} – ${endDate.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  const handleEdit = () => {
    dispatch(openEventModal({ editingId: event.id }));
  };

  const handleDelete = async () => {
    try {
      await deleteEvent({ variables: { id: event.id } });
      navigate('/');
    } catch (err) {
      console.error('Failed to delete:', err);
    }
  };

  return (
    <div className="glass flex h-full flex-col overflow-auto rounded-2xl safe-bottom sm:rounded-3xl">
      {/* Top bar */}
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <Button
          variant="ghost"
          size="icon"
          className="touch-target"
          onClick={() => navigate('/')}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <span className="flex-1 text-sm font-medium">Event Details</span>
        <SaveStatusText status={status} />
        {/* Only the creator can edit or delete. Values edit in place; the pencil opens
            the form as a fallback for changing everything at once. */}
        {event.isOwner && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="touch-target"
              onClick={handleEdit}
              aria-label="Edit all fields"
              title="Edit all fields"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="touch-target text-destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
          </>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col gap-6 px-4 py-6 sm:px-6">
        {/* Title with color accent */}
        <div>
          <div className="mb-3 h-1 w-16 rounded-full bg-primary" />
          <h1 className="flex items-start text-2xl font-bold text-foreground">
            <InlineIconButton
              event={event}
              editable={editable}
              open={iconPickerOpen}
              onOpenChange={setIconPickerOpen}
              className="mr-2 h-6 w-6 shrink-0 translate-y-[0.2em] text-primary"
            />
            <InlineText
              value={event.title}
              label="Title"
              required
              editable={editable}
              onSave={(title) => save({ title })}
              inputClassName="text-lg font-semibold"
            >
              <span className="min-w-0 wrap-anywhere">{event.title}</span>
            </InlineText>
          </h1>
          {editable && iconPickerOpen && (
            <div className="mt-3 max-w-md">
              <InlineIconPicker
                event={event}
                onSave={(icon) => save({ icon })}
                onClose={() => setIconPickerOpen(false)}
              />
            </div>
          )}
        </div>

        {/* Time */}
        <div className="flex items-start gap-3">
          <Clock className="mt-1 h-5 w-5 shrink-0 text-primary" />
          <div className="max-w-md flex-1">
            <InlineTime event={event} editable={editable} onSave={save}>
              <div>
                <p className="font-medium text-foreground">{dateStr}</p>
                <p className="text-sm text-muted-foreground">{timeStr}</p>
              </div>
            </InlineTime>
          </div>
        </div>

        {/* Location */}
        {(event.location || editable) && (
          <div className="flex items-start gap-3">
            <MapPin className="mt-1 h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 max-w-md flex-1">
              <InlineText
                value={event.location ?? ''}
                label="Location"
                placeholder="Add location"
                editable={editable}
                onSave={(location) => save({ location })}
              >
                {event.location ? (
                  <p className="text-foreground wrap-anywhere">
                    <LinkedText text={event.location} />
                  </p>
                ) : (
                  <p className="text-muted-foreground/70">Add location</p>
                )}
              </InlineText>
            </div>
          </div>
        )}

        {/* Description */}
        {(event.description || editable) && (
          <>
            <Separator />
            <div className="flex items-start gap-3">
              <AlignLeft className="mt-1 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 max-w-2xl flex-1">
                <InlineText
                  value={event.description ?? ''}
                  label="Description"
                  placeholder="Add description"
                  multiline
                  editable={editable}
                  onSave={(description) => save({ description })}
                >
                  {event.description ? (
                    <p className="whitespace-pre-wrap wrap-anywhere text-muted-foreground">
                      <LinkedText text={event.description} />
                    </p>
                  ) : (
                    <p className="text-muted-foreground/70">Add description</p>
                  )}
                </InlineText>
              </div>
            </div>
          </>
        )}

        <Separator />
        <p className="text-sm text-muted-foreground">Created by {event.creator.name}</p>
        <div className="flex max-w-md flex-col gap-6">
          <AttendeeList event={event} />
          <ParticipationControls event={event} shareToken={shareToken} />
          <SplitCostsButton event={event} className="w-fit" />
        </div>
      </div>
    </div>
  );
}
