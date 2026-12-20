import { storeUrl } from "@/lib/brand";
import { pushMarketingEvent, type MarketingCtaLocation } from "@/lib/seo/analytics";
import { cn } from "@/lib/utils";

export type StorePlacement = "hero" | "footer" | "header" | "blog" | MarketingCtaLocation;

export function StoreBadge({
  variant,
  reduce,
  className,
  onClick,
  placement = "hero",
}: {
  variant: "play" | "apple";
  reduce?: boolean | null;
  className?: string;
  onClick?: () => void;
  placement?: StorePlacement;
}) {
  const isPlay = variant === "play";

  return (
    <a
      href={storeUrl(isPlay ? "play" : "apple", placement)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={isPlay ? "Get Feezo on Google Play" : "Download Feezo on the App Store"}
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 items-center justify-center transition",
        !reduce && "hover:-translate-y-0.5 active:scale-[0.98]",
        className,
      )}
    >
      {isPlay ? (
        <img
          src="/badges/google-play.png"
          alt="Get it on Google Play"
          width={155}
          height={60}
          className="block h-[60px] w-[155px]"
        />
      ) : (
        <img
          src="/badges/app-store.svg"
          alt="Download on the App Store"
          width={135}
          height={45}
          className="block h-[45px] w-[135px]"
        />
      )}
    </a>
  );
}

/** Side-by-side App Store + Google Play badges for marketing CTAs. */
export function StoreBadgeRow({
  reduce,
  ctaLocation,
  className,
  placement,
}: {
  reduce: boolean | null;
  ctaLocation: MarketingCtaLocation;
  className?: string;
  placement?: StorePlacement;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-2", className)}>
      <StoreBadge
        variant="apple"
        reduce={reduce}
        placement={placement ?? ctaLocation}
        onClick={() =>
          pushMarketingEvent("app_download_click", {
            cta_location: ctaLocation,
            store: "app_store",
          })
        }
      />
      <StoreBadge
        variant="play"
        reduce={reduce}
        placement={placement ?? ctaLocation}
        onClick={() =>
          pushMarketingEvent("app_download_click", {
            cta_location: ctaLocation,
            store: "google_play",
          })
        }
      />
    </div>
  );
}
