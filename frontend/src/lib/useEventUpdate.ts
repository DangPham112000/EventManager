import { useEffect, useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { UPDATE_EVENT } from '@/graphql/mutations';
import { GET_EVENTS } from '@/graphql/queries';

export interface EventChanges {
  title?: string;
  description?: string;
  location?: string;
  startTime?: string;
  endTime?: string;
  /** An icon key, "none", or null to go back to the icon suggested from the title. */
  icon?: string | null;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** Saves changes to one event and reports how the last save went. */
export function useEventUpdate(eventId: string) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [updateEvent] = useMutation(UPDATE_EVENT, { refetchQueries: [{ query: GET_EVENTS }] });

  // "Saved" fades after a moment; errors stay until the next save.
  useEffect(() => {
    if (status !== 'saved') return;
    const timer = setTimeout(() => setStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const save = async (input: EventChanges): Promise<boolean> => {
    setStatus('saving');
    try {
      await updateEvent({ variables: { id: eventId, input } });
      setStatus('saved');
      return true;
    } catch (err) {
      console.error('Failed to save event:', err);
      setStatus('error');
      return false;
    }
  };

  return { save, status };
}

