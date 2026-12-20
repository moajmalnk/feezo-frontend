import qrcode from "qrcode-generator";

import { appDownloadQrUrl } from "@/lib/app-download";
import { cn } from "@/lib/utils";

function qrImageSrc(url: string): string {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 6, margin: 8, scalable: true });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Desktop “Scan to download app” QR for the /download page.
 * Encodes https://www.feezo.app/get?src=qr.
 * Hidden on small screens (already on a phone); shown from md up.
 */
export function AppDownloadQr({ className }: { className?: string }) {
  const src = qrImageSrc(appDownloadQrUrl());

  return (
    <aside
      aria-label="Scan to download the Feezo app"
      className={cn("hidden flex-col items-center md:flex", className)}
    >
      <div className="flex flex-col items-center rounded-2xl bg-[#4A6F5C] px-4 pb-4 pt-4 shadow-[0_12px_32px_-12px_rgba(20,50,40,0.45)]">
        <p className="mb-3 text-center text-[13px] font-medium leading-[1.25] text-white">
          Scan to
          <br />
          download app
        </p>
        <div className="rounded-xl bg-white p-2">
          <img
            src={src}
            alt="QR code to download the Feezo app"
            width={200}
            height={200}
            className="block h-[200px] w-[200px]"
          />
        </div>
      </div>
    </aside>
  );
}
