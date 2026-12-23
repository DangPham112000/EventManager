import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { GET_EVENTS } from '@/graphql/queries';
import { useEventBills } from '@/lib/useEventBills';
import { useAppSelector } from '@/store';
import { CalendarView } from '@/components/calendar/CalendarView';
import { UpcomingList } from '@/components/calendar/UpcomingList';
import { Loader2 } from 'lucide-react';

interface EventData {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  description?: string;
  location?: string;
  icon?: string | null;
  participation: 'JOINED' | 'INTERESTED';
  creator: { id: string; name: string };
}

/**
 * Dashboard page — main calendar view.
 * Fetches events from GraphQL and passes them to CalendarView.
 */
export function Dashboard() {
  const filter = useAppSelector((s) => s.ui.participationFilter);
  const calendarView = useAppSelector((s) => s.ui.calendarView);
  const { data, loading, error } = useQuery<{ getEvents: EventData[] }>(GET_EVENTS);
  const bills = useEventBills();

  // Map GraphQL events to FullCalendar format
  const calendarEvents = useMemo(() => {
    if (!data?.getEvents) return [];
    return data.getEvents
      .filter((evt) => filter === 'ALL' || evt.participation === filter)
      .map((evt) => ({
      id: evt.id,
      title: evt.title,
      start: evt.startTime,
      end: evt.endTime,
      classNames: [
        ...(evt.participation === 'INTERESTED' ? ['fc-event-interested'] : []),
        ...(bills?.has(evt.id) ? ['fc-event-has-bill'] : []),
      ],
      extendedProps: {
        participation: evt.participation,
        description: evt.description,
        location: evt.location,
        icon: evt.icon,
        creator: evt.creator,
        hasBill: bills?.has(evt.id) ?? false,
      },
    }));
  }, [data, filter, bills]);

  // Only the first load: a refresh keeps the current content on screen
  if (loading && !data) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="rounded-full bg-destructive/10 p-3">
          <span className="text-2xl">⚠️</span>
        </div>
        <p className="text-sm text-muted-foreground">
          Failed to load events. Make sure the backend is running.
        </p>
        <p className="text-xs text-muted-foreground/60">{error.message}</p>
      </div>
    );
  }

  return (
    <div className="glass h-full overflow-hidden rounded-2xl sm:rounded-3xl">
      {calendarView === 'listUpcoming' ? (
        <UpcomingList events={calendarEvents} />
      ) : (
        <CalendarView events={calendarEvents} />
      )}
    </div>
  );
}
