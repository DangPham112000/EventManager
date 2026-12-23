import { ReceiptText, Wallet } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { Event } from '@/graphql/types';
import { useEventBills } from '@/lib/useEventBills';
import { cn } from '@/lib/utils';

/** Bill Splitter, another app of the ecosystem on the same Clerk sign-in. */
const billSplitterUrl = (
  (import.meta.env.VITE_BILL_SPLITTER_URL as string | undefined) || 'https://bills.dantepham.site'
).replace(/\/$/, '');

/**
 * Opens the event's splitter in Bill Splitter, which creates it on the spot the first time
 * (title, dates and attendees copied from the event; DAN-96). Only attendees see it, since
 * Bill Splitter reads the event with the user's own sign-in.
 *
 * Plain "Split costs" while the event has no bill, green "Open bill" once it has one.
 */
export function SplitCostsButton({ event, className }: { event: Event; className?: string }) {
  const bill = useEventBills()?.get(event.id);
  if (!event.isOwner && !event.participation) return null;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <a
        href={`${billSplitterUrl}/events/${encodeURIComponent(event.id)}`}
        target="_blank"
        rel="noreferrer"
        className={cn(
          buttonVariants({ variant: bill ? 'ghost' : 'outline' }),
          'gap-2 touch-target',
          // Not "outline": its glass background would hide the green.
          bill &&
            'border-success/40 bg-success-soft text-success hover:bg-success-soft hover:text-success hover:brightness-105 dark:hover:bg-success-soft',
        )}
      >
        {bill ? <ReceiptText className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
        {bill ? 'Open bill' : 'Split costs'}
      </a>
      {bill && bill.name === null && (
        <p className="text-xs text-muted-foreground">
          You are not in this bill yet. Open it to see who can add you.
        </p>
      )}
    </div>
  );
}
