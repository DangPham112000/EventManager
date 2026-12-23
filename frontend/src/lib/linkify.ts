export interface TextPart {
  text: string;
  /** Set when the text is a web address. Always http or https. */
  href?: string;
}

const URL_PATTERN = /\b(?:https?:\/\/|www\.)[\p{L}\p{N}][^\s<>"]*/giu;

const BRACKETS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

/** Drops punctuation that belongs to the sentence, not the address: "(see https://a.b/c)." */
function trimUrl(url: string): string {
  let end = url.length;
  while (end > 0) {
    const last = url[end - 1];
    const open = BRACKETS[last];
    if (open) {
      // Keep a closing bracket that was opened inside the address, e.g. /wiki/Jilin_(city).
      const body = url.slice(0, end);
      if (body.split(open).length >= body.split(last).length) break;
    } else if (!/[.,;:!?'*…“”‘’]/.test(last)) {
      break;
    }
    end--;
  }
  return url.slice(0, end);
}

/** Splits text into plain parts and web addresses, in order. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = trimUrl(match[0]);
    const href = /^www\./i.test(url) ? `https://${url}` : url;
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    parts.push({ text: url, href });
    from = match.index + url.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
