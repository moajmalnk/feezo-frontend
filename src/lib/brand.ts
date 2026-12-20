/** Product identity — used in chrome, PWA, and auth. */
export const BRAND = {
  name: "Feezo",
  tagline: "Edu Books",
  /** Full-resolution mark (schema, OG, large chrome). */
  mark: "/icons/feezo-mark.webp",
  /** UI mark sized for header/nav (~36–48 CSS px at 2x). */
  markUi: "/icons/feezo-mark-96.webp",
  /** Tenant workspace host suffix (subdomain.feezo.app). */
  tenantHostSuffix: "feezo.app",
  /** Google Play listing — used by marketing store badges. */
  playStoreUrl: "https://play.google.com/store/apps/details?id=com.bzole.feezo",
  appStoreUrl: "https://apps.apple.com/in/app/feezo/id6811416005",
  /** App Store Connect provider token. Leave empty until SEO supplies it. */
  appStoreProviderToken: "",
  /** Smart download landing — QR codes encode /get so phones open the matching store. */
  downloadPath: "/download",
  downloadUrl: "https://www.feezo.app/download",
  getPath: "/get",
  getUrl: "https://www.feezo.app/get",
  qrUrl: "https://www.feezo.app/get?src=qr",
  contactPath: "/contact",
  supportPath: "/support",
  contact: {
    email: "info@feezo.app",
    phoneDisplay: "+91 94473 39048",
    phoneE164: "+919447339048",
    whatsappDisplay: "+91 94473 39048",
    /** wa.me expects digits only, no + */
    whatsappNumber: "919447339048",
    location: "Malappuram, Kerala",
    registeredAddress:
      "Building No. 15-566/G, Kuzhimanna, Melekeezhisseri, Malappuram, Kerala - 673641",
    country: "India",
    hours: "Mon – Sat · 9:30 AM – 6:30 PM IST",
    responseTime: "Replies within 1 business day",
    mapQuery: "Building No. 15-566/G, Kuzhimanna, Melekeezhisseri, Malappuram, Kerala 673641",
  },
  legal: {
    termsPath: "/terms",
    privacyPath: "/privacy",
    refundPolicyPath: "/refund-policy",
    paymentPolicyPath: "/payment-policy",
    dataDeletionPath: "/data-deletion",
    termsUrl: "https://www.feezo.app/terms",
    privacyUrl: "https://www.feezo.app/privacy",
    refundPolicyUrl: "https://www.feezo.app/refund-policy",
    paymentPolicyUrl: "https://www.feezo.app/payment-policy",
    dataDeletionUrl: "https://www.feezo.app/data-deletion",
    supportEmail: "support@feezo.app",
    operator: "MAC ADZ",
    operatorNotice:
      "Feezo (feezo.app) is a proprietary software platform owned and operated by MAC ADZ. All payment processing, merchant billing, and settlements are managed under MAC ADZ.",
  },
} as const;

function storePlacement(placement: string): string {
  if (placement === "download") return "hero";
  return placement.replace(/[^a-z0-9_-]/gi, "") || "hero";
}

export function storeUrl(store: "play" | "apple", placement: string): string {
  const campaign = `download_${storePlacement(placement)}`;
  if (store === "play") {
    const referrer = `utm_source=feezo.app&utm_medium=website&utm_campaign=${campaign}`;
    return `${BRAND.playStoreUrl}&referrer=${encodeURIComponent(referrer)}`;
  }
  const token = BRAND.appStoreProviderToken.trim();
  const params = new URLSearchParams();
  if (token) params.set("pt", token);
  params.set("ct", campaign);
  params.set("mt", "8");
  return `https://apps.apple.com/app/id6811416005?${params.toString()}`;
}

/** Canonical school workspace host, e.g. nice.feezo.app */
export function formatTenantHost(subdomain: string): string {
  const slug = subdomain.trim().toLowerCase();
  return slug ? `${slug}.${BRAND.tenantHostSuffix}` : BRAND.tenantHostSuffix;
}
