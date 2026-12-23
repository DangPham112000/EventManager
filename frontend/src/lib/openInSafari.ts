import type { MouseEvent } from 'react';

/**
 * True in the app added to the iPhone Home Screen, on iOS 17 or later. There iOS shows
 * links to other sites in a view inside the app, whatever their target is.
 */
function inIphoneHomeScreenApp(): boolean {
  const { standalone } = navigator as Navigator & { standalone?: boolean };
  const version = /iPhone OS (\d+)_/.exec(navigator.userAgent)?.[1];
  return standalone === true && Number(version) >= 17;
}

/**
 * Click handler for a link to another site: from the Home Screen app it opens Safari.
 * iOS gives web apps no way to open the default browser. `x-safari-https:` always means
 * Safari, is not documented by Apple and is not known to work before iOS 17. Everywhere
 * else, and for plain http, the link keeps its normal behaviour.
 */
export function openInSafari(e: MouseEvent<HTMLAnchorElement>) {
  const { href } = e.currentTarget;
  if (!href.startsWith('https://') || !inIphoneHomeScreenApp()) return;
  e.preventDefault();
  window.location.href = `x-safari-${href}`;
}
