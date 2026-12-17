export type MarketingCtaLocation =
  | "header"
  | "hero"
  | "floating"
  | "footer"
  | "form"
  | "download"
  | "support"
  | "why_feezo"
  | "who_its_for"
  | "product"
  | "features"
  | "setup"
  | "pricing"
  | "home_section"
  | "locations"
  | "blog";

/**
 * Feezo marketing CTA events (dataLayer `event` name).
 *
 * GA4 key-event mapping (via gtag dual-write):
 * - lead_form_submit → generate_lead  (contact / blog form success only)
 * - sign_up          → sign_up        (trial account created)
 * - whatsapp_click / call_click → contact
 * - trial_start / demo_request → select_content (intent clicks — NOT generate_lead)
 * - app_download_click → select_content
 *
 * Do not also create GTM tags that re-fire generate_lead/sign_up/contact on the
 * raw dataLayer custom event names, or conversions will double-count.
 */
export type MarketingEventName =
  | "trial_start"
  | "demo_request"
  | "lead_form_submit"
  | "sign_up"
  | "whatsapp_click"
  | "call_click"
  | "app_download_click";

/** Map marketing CTAs to GA4 recommended event names where possible. */
const GA4_EVENT_ALIAS: Partial<Record<MarketingEventName, string>> = {
  lead_form_submit: "generate_lead",
  sign_up: "sign_up",
  whatsapp_click: "contact",
  call_click: "contact",
  // Intent clicks — funnel only; do not mark these as Key Events.
  trial_start: "select_content",
  demo_request: "select_content",
  app_download_click: "select_content",
};

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function pushMarketingEvent(
  event: MarketingEventName,
  params: {
    page_path?: string;
    cta_location: MarketingCtaLocation;
    [key: string]: unknown;
  },
): void {
  if (typeof window === "undefined") return;
  const pagePath = params.page_path ?? window.location.pathname;
  const method =
    params.method ??
    (event === "whatsapp_click"
      ? "whatsapp"
      : event === "call_click"
        ? "phone"
        : event === "sign_up"
          ? "school_signup"
          : event === "lead_form_submit"
            ? "form"
            : undefined);

  const payload = {
    event,
    page_path: pagePath,
    ...(method ? { method } : {}),
    ...params,
  };

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);

  // Dual-write so GA4 picks up events even if a GTM trigger is missing.
  if (typeof window.gtag === "function") {
    const ga4Name = GA4_EVENT_ALIAS[event] || event;
    window.gtag("event", ga4Name, {
      event_category: "marketing",
      event_label: params.cta_location,
      page_path: pagePath,
      feezo_event: event,
      content_type: event === "trial_start" || event === "demo_request" ? "cta" : undefined,
      content_id: event === "trial_start" || event === "demo_request" ? event : undefined,
      ...(method ? { method } : {}),
      ...params,
    });
  }
}
