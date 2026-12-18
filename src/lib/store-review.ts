import { detectAppStoreTarget, storeUrlForTarget, type AppStoreTarget } from "@/lib/app-download";
import { BRAND } from "@/lib/brand";

const STORAGE_KEY = "feezo.storeReview.v1";
const EVENT = "feezo:store-review";

/** Ask after this many successful fee/receipt actions. */
const MIN_SUCCESSES = 1;
/** Do not ask again for this long after dismiss / later. */
const COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;
/** Brief delay so the success toast is visible first. */
const PROMPT_DELAY_MS = 1600;

type StoreReviewState = {
  successCount: number;
  dismissedAt: number | null;
  ratedAt: number | null;
};

function emptyState(): StoreReviewState {
  return { successCount: 0, dismissedAt: null, ratedAt: null };
}

function readState(): StoreReviewState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<StoreReviewState>;
    return {
      successCount: typeof parsed.successCount === "number" ? parsed.successCount : 0,
      dismissedAt: typeof parsed.dismissedAt === "number" ? parsed.dismissedAt : null,
      ratedAt: typeof parsed.ratedAt === "number" ? parsed.ratedAt : null,
    };
  } catch {
    return emptyState();
  }
}

function writeState(next: StoreReviewState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota / private mode */
  }
}

function inCooldown(state: StoreReviewState, now = Date.now()): boolean {
  if (state.ratedAt) return true;
  if (state.dismissedAt && now - state.dismissedAt < COOLDOWN_MS) return true;
  return false;
}

function shouldPrompt(state: StoreReviewState): boolean {
  if (inCooldown(state)) return false;
  return state.successCount >= MIN_SUCCESSES;
}

/** Store listing URL for the current device (Play / App Store / download hub). */
export function storeReviewUrl(ua = typeof navigator !== "undefined" ? navigator.userAgent : ""): string {
  const target: AppStoreTarget = detectAppStoreTarget(ua);
  const url = storeUrlForTarget(target);
  return url || BRAND.downloadUrl;
}

/**
 * Call after a confirmed parent payment or office receipt create.
 * Soft prompt only (native In-App Review lives in the store wrapper repo).
 */
export function maybeRequestStoreReview(): void {
  if (typeof window === "undefined") return;
  const state = readState();
  state.successCount += 1;
  writeState(state);
  if (!shouldPrompt(state)) return;
  window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent(EVENT));
  }, PROMPT_DELAY_MS);
}

export function markStoreReviewRated(): void {
  const state = readState();
  state.ratedAt = Date.now();
  writeState(state);
}

export function markStoreReviewDismissed(): void {
  const state = readState();
  if (state.ratedAt) return;
  state.dismissedAt = Date.now();
  writeState(state);
}

export function subscribeStoreReviewPrompt(onPrompt: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onPrompt();
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
