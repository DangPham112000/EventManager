// Client for Bill Splitter's GraphQL API. Event Manager calls it server to server with the user's
// own Clerk session token, so Bill Splitter decides what the user may see about each bill.
// Nothing is stored here: bills are linked, unlinked and deleted in Bill Splitter.

/** Internal address on the shared `ecosystem` Docker network (alias set in Bill Splitter's compose). */
const graphqlUrl = () =>
  process.env.BILL_SPLITTER_GRAPHQL_URL || 'http://bill-splitter-backend:4000/graphql';

const TIMEOUT_MS = 5000;

/** Bill Splitter's limit for one call. */
const MAX_EVENTS_PER_CALL = 1000;

/** An event that has a bill (a splitter in Bill Splitter). */
export interface EventBill {
  eventId: string;
  /** The bill's name, or null when the user is not in it yet. */
  name: string | null;
}

const QUERY = `query ($ids: [ID!]!) {
  splittersOfEvents(eventManagerEventIds: $ids) { eventManagerEventId splitter { name } }
}`;

interface SplittersOfEventsResponse {
  data?: {
    splittersOfEvents: { eventManagerEventId: string; splitter: { name: string } | null }[];
  } | null;
  errors?: { message: string }[];
}

async function fetchBills(token: string, ids: string[]): Promise<EventBill[]> {
  const response = await fetch(graphqlUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query: QUERY, variables: { ids } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => null)) as SplittersOfEventsResponse | null;
  if (body?.errors?.length) throw new Error(body.errors[0]!.message);
  if (!response.ok || !body?.data) throw new Error(`HTTP ${response.status}`);
  return body.data.splittersOfEvents.map(({ eventManagerEventId, splitter }) => ({
    eventId: eventManagerEventId,
    name: splitter?.name ?? null,
  }));
}

/**
 * The bills of these events; events without one are left out. Null when Bill Splitter cannot be
 * asked, which is not the same as "no bills": the calendar works on without showing either.
 */
export async function getEventBills(token: string, eventIds: string[]): Promise<EventBill[] | null> {
  const chunks: string[][] = [];
  for (let i = 0; i < eventIds.length; i += MAX_EVENTS_PER_CALL) {
    chunks.push(eventIds.slice(i, i + MAX_EVENTS_PER_CALL));
  }
  try {
    return (await Promise.all(chunks.map((ids) => fetchBills(token, ids)))).flat();
  } catch (error) {
    console.warn('Bill Splitter:', (error as Error).message);
    return null;
  }
}
