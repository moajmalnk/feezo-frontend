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

export type MarketingEventName =
  | "trial_start"
  | "demo_request"
  | "lead_form_submit"
  | "whatsapp_click"
  | "call_click"
  | "app_download_click";

/** Map marketing CTAs to GA4 recommended event names where possible. */
const GA4_EVENT_ALIAS: Partial<Record<MarketingEventName, string>> = {
  trial_start: "generate_lead",
  demo_request: "generate_lead",
  lead_form_submit: "generate_lead",
  whatsapp_click: "contact",
  call_click: "contact",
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
  const payload = {
    event,
    page_path: pagePath,
    ...params,
  };

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);

  // Dual-write so GA4 picks up key events even if a GTM trigger is missing.
  if (typeof window.gtag === "function") {
    const ga4Name = GA4_EVENT_ALIAS[event] || event;
    window.gtag("event", ga4Name, {
      event_category: "marketing",
      event_label: params.cta_location,
      page_path: pagePath,
      feezo_event: event,
      ...params,
    });
  }
}
