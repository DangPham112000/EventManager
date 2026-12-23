import { useEffect, useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { GET_EVENT_BILLS } from '@/graphql/queries';
import type { EventBill, EventBillsData } from '@/graphql/types';

/**
 * The bills of the user's events, by event id, or null while that is unknown (still loading, or
 * Bill Splitter cannot be reached). Loaded apart from the events so the calendar never waits.
 *
 * Bills are made and removed in Bill Splitter, usually in another tab, so this asks again every
 * time the user comes back to this one.
 */
export function useEventBills(): Map<string, EventBill> | null {
  const { data, refetch } = useQuery<EventBillsData>(GET_EVENT_BILLS);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refetch().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refetch]);

  const bills = data?.eventBills;
  return useMemo(() => (bills ? new Map(bills.map((bill) => [bill.eventId, bill])) : null), [bills]);
}
