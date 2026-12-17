/**
 * Free X (Twitter) Web Intent share — no API keys or paid credits.
 * Opens the compose dialog; the user still clicks Post on X.
 */

function weightedLen(text: string): number {
  return text.replace(/https?:\/\/\S+/giu, "u".repeat(23)).length;
}

/** Compose title + optional excerpt + URL within X's ~280 weighted limit. */
export function composeFeezoXShareText(
  title: string,
  url: string,
  summary?: string | null,
  maxLen = 280,
): string {
  const t = title.trim() || "Feezo blog";
  const u = url.trim();
  const s = (summary || "").trim();
  const urlBudget = /^https?:\/\//i.test(u) ? 23 : u.length;
  const allow = Math.max(0, maxLen - urlBudget - 2);

  let body = t;
  if (s && s.toLowerCase() !== t.toLowerCase()) {
    body = `${t}\n\n${s}`;
  }
  if (body.length > allow) {
    const cut = Math.max(0, allow - 1);
    body = cut > 0 ? `${body.slice(0, cut).trimEnd()}…` : "";
  }
  if (!u) return body.slice(0, maxLen);
  if (!body) return u;
  let out = `${body}\n\n${u}`;
  if (weightedLen(out) > maxLen) {
    const allowTitle = Math.max(0, maxLen - urlBudget - 2);
    const short =
      t.length > allowTitle ? `${t.slice(0, Math.max(0, allowTitle - 1)).trimEnd()}…` : t;
    out = short ? `${short}\n\n${u}` : u;
  }
  return out;
}

/** https://x.com/intent/post — free, no developer API. */
export function feezoXIntentShareUrl(
  title: string,
  url: string,
  summary?: string | null,
): string {
  const text = composeFeezoXShareText(title, url, summary);
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}
