import { useEffect, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BRAND } from "@/lib/brand";
import {
  markStoreReviewDismissed,
  markStoreReviewRated,
  storeReviewUrl,
  subscribeStoreReviewPrompt,
} from "@/lib/store-review";

/** Soft store-review sheet after fee paid / receipt created (throttled in store-review.ts). */
export function StoreReviewPrompt() {
  const [open, setOpen] = useState(false);

  useEffect(() => subscribeStoreReviewPrompt(() => setOpen(true)), []);

  function openStore() {
    markStoreReviewRated();
    setOpen(false);
    const url = storeReviewUrl();
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) markStoreReviewDismissed();
        setOpen(next);
      }}
    >
      <AlertDialogContent className="max-w-[360px] rounded-2xl sm:rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Enjoying {BRAND.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            A short store review helps other schools and academies find Feezo. It takes under a
            minute.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:flex-row-reverse sm:justify-start">
          <AlertDialogAction
            className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
            onClick={(event) => {
              event.preventDefault();
              openStore();
            }}
          >
            Rate {BRAND.name}
          </AlertDialogAction>
          <AlertDialogCancel className="rounded-full">Not now</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
