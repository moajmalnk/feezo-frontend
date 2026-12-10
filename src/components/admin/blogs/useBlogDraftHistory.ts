import { useCallback, useEffect, useRef, useState } from "react";

import type {
  BlogFAQPayload,
  ContentBlockPayload,
  LeadPopupPayload,
} from "@/lib/api/blogs";

export type BlogDraftSnapshot = {
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  thumbnail: string;
  thumbnailAlt: string;
  published: boolean;
  featured: boolean;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  canonicalUrl: string;
  ogImageUrl: string;
  robots: string;
  blocks: ContentBlockPayload[];
  faqs: BlogFAQPayload[];
  leadPopup: LeadPopupPayload;
  postType?: string;
  showToc?: boolean;
  authorId?: string;
  reviewedById?: string;
};

const MAX_STACK = 80;
const DEBOUNCE_MS = 450;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isInsideTipTap(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(".ProseMirror") || target.closest(".feezo-rte-content"),
  );
}

function isTypingShortcutTarget(target: EventTarget | null): boolean {
  // Native browser undo inside plain inputs is weak for controlled React
  // fields; we own those. TipTap already has solid history — leave it alone.
  return isInsideTipTap(target);
}

export function useBlogDraftHistory(
  draftJson: string,
  applyDraft: (draft: BlogDraftSnapshot) => void,
  enabled: boolean,
) {
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const pastRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const currentRef = useRef(draftJson);
  const applyingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seededRef = useRef(false);

  const syncFlags = useCallback(() => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
  }, []);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  // Seed / reset when editor finishes loading a blog
  useEffect(() => {
    if (!enabled) {
      seededRef.current = false;
      pastRef.current = [];
      futureRef.current = [];
      clearTimer();
      syncFlags();
      return;
    }
    if (!seededRef.current) {
      currentRef.current = draftJson;
      pastRef.current = [];
      futureRef.current = [];
      seededRef.current = true;
      syncFlags();
    }
  }, [enabled, draftJson, syncFlags]);

  // Debounced push of settled drafts
  useEffect(() => {
    if (!enabled || !seededRef.current) return;
    if (applyingRef.current) {
      currentRef.current = draftJson;
      applyingRef.current = false;
      return;
    }
    if (draftJson === currentRef.current) return;

    clearTimer();
    timerRef.current = setTimeout(() => {
      const prev = currentRef.current;
      if (draftJson === prev) return;
      pastRef.current = [...pastRef.current, prev].slice(-MAX_STACK);
      futureRef.current = [];
      currentRef.current = draftJson;
      syncFlags();
    }, DEBOUNCE_MS);

    return clearTimer;
  }, [draftJson, enabled, syncFlags]);

  const applyJson = useCallback(
    (json: string) => {
      try {
        const draft = JSON.parse(json) as BlogDraftSnapshot;
        applyingRef.current = true;
        currentRef.current = json;
        applyDraft(draft);
        syncFlags();
      } catch {
        // ignore corrupt stack entries
      }
    },
    [applyDraft, syncFlags],
  );

  const undo = useCallback(() => {
    if (!enabled || pastRef.current.length === 0) return false;
    clearTimer();
    const prev = pastRef.current[pastRef.current.length - 1]!;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [...futureRef.current, currentRef.current].slice(-MAX_STACK);
    applyJson(prev);
    return true;
  }, [applyJson, enabled]);

  const redo = useCallback(() => {
    if (!enabled || futureRef.current.length === 0) return false;
    clearTimer();
    const next = futureRef.current[futureRef.current.length - 1]!;
    futureRef.current = futureRef.current.slice(0, -1);
    pastRef.current = [...pastRef.current, currentRef.current].slice(-MAX_STACK);
    applyJson(next);
    return true;
  }, [applyJson, enabled]);

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey) return;

      const key = e.key.toLowerCase();
      const isUndo = key === "z" && !e.shiftKey;
      const isRedo = key === "y" || (key === "z" && e.shiftKey);
      if (!isUndo && !isRedo) return;

      // Let TipTap own undo/redo while its editor is focused
      if (isTypingShortcutTarget(e.target)) return;

      // Ignore when a modal/dialog traps focus outside the draft form
      if (
        e.target instanceof Element &&
        e.target.closest('[role="dialog"], [data-radix-alert-dialog-content]')
      ) {
        return;
      }

      // Prefer our history for controlled fields / tables / switches
      if (!isEditableTarget(e.target) && e.target instanceof Element) {
        // still allow shortcuts when focus is on buttons/labels inside editor
      }

      if (isUndo) {
        if (pastRef.current.length === 0) return;
        e.preventDefault();
        undo();
        return;
      }

      if (isRedo) {
        if (futureRef.current.length === 0) return;
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [enabled, undo, redo]);

  return { canUndo, canRedo, undo, redo };
}
