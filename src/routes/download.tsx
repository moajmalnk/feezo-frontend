import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppDownloadQr } from "@/components/marketing/AppDownloadQr";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { StoreBadge } from "@/components/marketing/StoreBadge";
import "@/file-routes";
import { DOWNLOAD_PAGE_CONTENT } from "@/lib/seo/download-page-content";
import { pushMarketingEvent } from "@/lib/seo/analytics";
import { applyDocumentSeo, PUBLIC_PAGE_SEO } from "@/lib/seo/public-pages";

export const Route = createFileRoute("/download")({
  component: DownloadRoute,
});

function DownloadRoute() {
  useEffect(() => {
    applyDocumentSeo(PUBLIC_PAGE_SEO.download);
  }, []);

  const p = DOWNLOAD_PAGE_CONTENT;

  return (
    <MarketingShell>
      <div className="bg-[#F7FCFA] px-5 py-12 text-[#0B1B33]">
        <div className="mx-auto max-w-5xl">
          <header className="mx-auto max-w-3xl text-center">
            <h1 className="text-[30px] font-bold tracking-tight sm:text-[40px]">{p.h1}</h1>
            <p className="mt-4 text-[16px] leading-relaxed text-[#64748B]">{p.intro}</p>
          </header>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <StoreBadge
              variant="apple"
              placement="hero"
              onClick={() =>
                pushMarketingEvent("app_download_click", {
                  cta_location: "download",
                  store: "app_store",
                })
              }
            />
            <StoreBadge
              variant="play"
              placement="hero"
              onClick={() =>
                pushMarketingEvent("app_download_click", {
                  cta_location: "download",
                  store: "google_play",
                })
              }
            />
          </div>

          <section className="mt-14">
            <h2 className="text-center text-[24px] font-bold">{p.audience.h2}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {p.audience.items.map((item) => (
                <article
                  key={item.title}
                  className="rounded-2xl border border-[#EEF2F0] bg-white p-6"
                >
                  <h3 className="text-[18px] font-semibold">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#64748B]">{item.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-14" aria-label="App screenshots">
            <h2 className="text-center text-[24px] font-bold">Screenshots</h2>
            <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
              {p.screenshots.map((shot) => (
                <li key={shot.src} className="rounded-2xl border border-[#EEF2F0] bg-white p-3">
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    width={414}
                    height={896}
                    loading="lazy"
                    className="mx-auto h-auto w-full max-w-[220px] rounded-xl"
                  />
                  <p className="mt-3 text-center text-[14px] text-[#64748B]">{shot.caption}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-14">
            <h2 className="text-center text-[24px] font-bold">{p.features.h2}</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {p.features.items.map((item) => (
                <li key={item.title} className="rounded-2xl border border-[#EEF2F0] bg-white p-5">
                  <h3 className="text-[17px] font-semibold">{item.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#64748B]">{item.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-14">
            <h2 className="text-center text-[24px] font-bold">{p.steps.h2}</h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {p.steps.items.map((item, index) => (
                <li key={item.title} className="rounded-2xl border border-[#EEF2F0] bg-white p-5">
                  <span className="text-[13px] font-semibold text-[#0F766E]">Step {index + 1}</span>
                  <h3 className="mt-2 text-[17px] font-semibold">{item.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#64748B]">{item.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-14">
            <h2 className="text-center text-[24px] font-bold">Frequently asked questions</h2>
            <div className="mx-auto mt-6 max-w-3xl space-y-4">
              {p.faqs.map((item) => (
                <article key={item.q} className="rounded-2xl border border-[#EEF2F0] bg-white p-5">
                  <h3 className="text-[17px] font-semibold">{item.q}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#64748B]">{item.a}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-14 text-center">
            <h2 className="text-[24px] font-bold">{p.closing.h2}</h2>
            <p className="mt-3 text-[15px] text-[#64748B]">{p.closing.body}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <StoreBadge variant="apple" placement="hero" />
              <StoreBadge variant="play" placement="hero" />
            </div>
            <p className="mt-6 text-[15px]">
              <Link
                to="/signup/$step"
                params={{ step: "school" }}
                className="font-semibold text-[#0F766E] underline-offset-2 hover:underline"
              >
                Start a 14-day trial
              </Link>
            </p>
            <nav
              aria-label="Related pages"
              className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[14px]"
            >
              <Link to="/features" className="text-[#0F766E] underline-offset-2 hover:underline">
                Features
              </Link>
              <Link to="/pricing" className="text-[#0F766E] underline-offset-2 hover:underline">
                Pricing
              </Link>
              <Link to="/setup" className="text-[#0F766E] underline-offset-2 hover:underline">
                Setup
              </Link>
              <Link
                to="/who-is-feezo-for"
                className="text-[#0F766E] underline-offset-2 hover:underline"
              >
                Who it&apos;s for
              </Link>
              <Link to="/contact" className="text-[#0F766E] underline-offset-2 hover:underline">
                Contact
              </Link>
            </nav>
          </section>

          <AppDownloadQr className="mt-12" />
        </div>
      </div>
    </MarketingShell>
  );
}
