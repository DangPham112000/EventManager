import { splitLinks } from '@/lib/linkify';

/** Event text whose web addresses open in a new tab. */
export function LinkedText({ text }: { text: string }) {
  return splitLinks(text).map(({ text: part, href }, i) =>
    href ? (
      <a
        key={i}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        // Above the edit button that InlineText stretches over the value.
        className="relative z-10 rounded-sm text-primary underline underline-offset-2 hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}
