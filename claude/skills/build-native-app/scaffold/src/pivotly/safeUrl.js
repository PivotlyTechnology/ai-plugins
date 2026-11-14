// Every link, form target, frame address or navigation built from a value goes through safeUrl() (D-103): the
// app runs on the Portal's origin, so a javascript: URL taken from data would run with the Portal's rights.
// It returns the URL for http:, https:, mailto:, tel: and blob: and for a fragment (#…), and undefined for
// anything else: javascript:, vbscript:, data:, and a relative path (which does not resolve in the blob:
// frame anyway, native-apps.md §2.3). `verify` fails on such a value not passed through it.
const ALLOWED = /^(?:https?:|mailto:|tel:|blob:)/i;

export function safeUrl(value) {
  if (typeof value !== 'string' && !(value instanceof URL)) return undefined;
  // Browsers ignore tabs, line breaks and other control characters inside a URL ("java\tscript:"), so the
  // scheme is read without them.
  const url = [...String(value)].filter((c) => c.charCodeAt(0) > 31 && c.charCodeAt(0) !== 127).join('').trim();
  if (url.startsWith('#')) return url;
  return ALLOWED.test(url) ? url : undefined;
}
