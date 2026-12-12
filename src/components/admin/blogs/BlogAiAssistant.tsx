import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import {
  mobileFabAnchorClass,
  mobileFabBottomClass,
} from "@/components/layout/MobileTabBar";
import {
  apiBlogAiChat,
  apiBlogAiFeedback,
  type BlogAiLocale,
  type BlogAiNavigation,
  type BlogAiPendingAction,
} from "@/lib/api/blog-ai";
import { BlogAiReply } from "@/components/admin/blogs/BlogAiReply";
import {
  applyBlogAiPatch,
  BLOG_AI_ASK_EVENT,
  BLOG_AI_OPEN_PARAM,
  readBlogAiDraft,
  sanitizeBlogAiPatch,
  type BlogAiAskDetail,
} from "@/lib/blog-ai-bridge";
import { cn } from "@/lib/utils";

type ThreadMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  pendingActions?: BlogAiPendingAction[];
  navigations?: BlogAiNavigation[];
  model?: string;
  failed?: boolean;
  rating?: "up" | "down" | null;
  feedbackNote?: string;
};

const STORAGE_KEY = "feezo.blog-ai.thread.v1";

const TIPS: Record<BlogAiLocale, Array<{ label: string; description: string; prompt: string }>> = {
  en: [
    {
      label: "Why publish is locked",
      description: "Read the live 19-rule checklist",
      prompt: "Why is publish locked on this post? List the failing checks and the next fix.",
    },
    {
      label: "Fix meta title",
      description: "30–60 characters with the keyword",
      prompt: "Check this meta title and propose a 30–60 character version with the focus keyword.",
    },
    {
      label: "Index status",
      description: "Indexed, not indexed, or pending",
      prompt: "What is the live Google index status of this URL, and what should I do next?",
    },
    {
      label: "Internal links",
      description: "Suggest Feezo pages to link",
      prompt: "Which internal Feezo links should this post add?",
    },
  ],
  ml: [
    {
      label: "പബ്ലിഷ് ലോക്ക്",
      description: "19 നിയമ ചെക്ക്‌ലിസ്റ്റ്",
      prompt: "ഈ പോസ്റ്റ് പബ്ലിഷ് ചെയ്യാൻ എന്തുകൊണ്ട് ലോക്ക് ആണ്? പരാജയപ്പെട്ട ചെക്കുകളും അടുത്ത പരിഹാരവും പറയൂ.",
    },
    {
      label: "മെറ്റാ ടൈറ്റിൽ",
      description: "30–60 അക്ഷരം",
      prompt: "ഈ മെറ്റാ ടൈറ്റിൽ പരിശോധിച്ച് ഫോക്കസ് കീവേഡോടെ 30–60 അക്ഷരത്തിൽ ഒരു പതിപ്പ് നിർദേശിക്കൂ.",
    },
    {
      label: "ഇൻഡക്സ് നില",
      description: "Indexed / pending / not indexed",
      prompt: "ഈ URL-ന്റെ Google ഇൻഡക്സ് നില എന്താണ്, അടുത്തത് എന്ത് ചെയ്യണം?",
    },
    {
      label: "ഇന്റേണൽ ലിങ്ക്",
      description: "Feezo പേജുകൾ",
      prompt: "ഈ പോസ്റ്റിൽ ഏത് Feezo ഇന്റേണൽ ലിങ്കുകൾ ചേർക്കണം?",
    },
  ],
};

function uid() {
  return `b_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadPersisted(): { locale: BlogAiLocale; messages: ThreadMessage[] } {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { locale: "en", messages: [] };
    const parsed = JSON.parse(raw) as { locale?: string; messages?: ThreadMessage[] };
    return {
      locale: parsed.locale === "ml" ? "ml" : "en",
      messages: Array.isArray(parsed.messages) ? parsed.messages.slice(-80) : [],
    };
  } catch {
    return { locale: "en", messages: [] };
  }
}

function reviewStages(locale: BlogAiLocale, question: string): string[] {
  const q = question.toLowerCase();
  if (locale === "ml") {
    if (q.includes("link") || q.includes("ലിങ്ക്")) {
      return ["തുറന്ന പോസ്റ്റ് വായിക്കുന്നു", "പ്രസിദ്ധീകരിച്ച Feezo പേജുകൾ ഒത്തുനോക്കുന്നു", "ലിങ്ക് നിർദേശം എഴുതുന്നു"];
    }
    if (q.includes("index") || q.includes("pending") || q.includes("ഇൻഡക്സ്")) {
      return ["തുറന്ന പോസ്റ്റ് വായിക്കുന്നു", "ലൈവ് ഇൻഡക്സ് നില പരിശോധിക്കുന്നു", "അടുത്ത നടപടി എഴുതുന്നു"];
    }
    if (q.includes("publish") || q.includes("lock") || q.includes("gate") || q.includes("പബ്ലിഷ്")) {
      return ["തുറന്ന പോസ്റ്റ് വായിക്കുന്നു", "19 നിയമ പബ്ലിഷ് ഗേറ്റ് ഓടിക്കുന്നു", "പരാജയങ്ങളും അടുത്ത പരിഹാരവും എഴുതുന്നു"];
    }
    return ["തുറന്ന പോസ്റ്റ് വായിക്കുന്നു", "ലൈവ് SEO റെക്കോർഡ് പരിശോധിക്കുന്നു", "നിർദേശം എഴുതുന്നു"];
  }
  if (q.includes("link")) {
    return ["Reading the open post", "Matching published Feezo pages", "Writing the link recommendations"];
  }
  if (q.includes("index") || q.includes("pending")) {
    return ["Reading the open post", "Checking the live index record", "Writing the next action"];
  }
  if (q.includes("publish") || q.includes("lock") || q.includes("gate")) {
    return ["Reading the open post", "Running the 19-rule publish gate", "Writing the failing checks and next fix"];
  }
  return ["Reading the open post", "Checking the live SEO record", "Writing the recommendation"];
}

function BlogAiReviewStatus({ locale, question }: { locale: BlogAiLocale; question: string }) {
  const stages = reviewStages(locale, question);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [question]);

  const stageIndex = elapsed < 2 ? 0 : elapsed < 6 ? 1 : 2;
  const current = stages[Math.min(stageIndex, stages.length - 1)];

  return (
    <div className="max-w-[92%] rounded-2xl border border-slate-200/90 bg-white px-3.5 py-3 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F766E]">
          {locale === "ml" ? "ബ്ലോഗ് AI അവലോകനം" : "Blog AI review"}
        </p>
        <p className="text-[11px] tabular-nums text-slate-400">{elapsed}s</p>
      </div>
      <div className="mt-2 flex items-center gap-2 text-sm text-slate-700">
        <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
        <span>{current}</span>
      </div>
      <div className="mt-3 flex gap-1.5">
        {stages.map((stage, index) => (
          <span
            key={stage}
            className={cn(
              "h-1 flex-1 rounded-full",
              index <= stageIndex ? "bg-[#0F766E]" : "bg-slate-200",
            )}
          />
        ))}
      </div>
      {elapsed >= 12 ? (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          {locale === "ml"
            ? "ലൈവ് പോസ്റ്റും SEO ഡാറ്റയും ഇപ്പോഴും പരിശോധിക്കുന്നു. മറുപടി ഒരു ബ്ലോക്കായി വരും."
            : "Still checking the live post and SEO data. The full recommendation arrives together."}
        </p>
      ) : null}
    </div>
  );
}

function followUps(locale: BlogAiLocale, last: string): string[] {
  const text = last.toLowerCase();
  if (locale === "ml") {
    if (text.includes("index") || text.includes("ഇൻഡക്സ്")) {
      return ["Pending ആണോ not indexed ആണോ?", "അടുത്ത GSC ചെക്ക് എപ്പോൾ?"];
    }
    return ["പബ്ലിഷ് ഗേറ്റ് വീണ്ടും പരിശോധിക്കൂ", "ഈ പോസ്റ്റിന് ഇന്റേണൽ ലിങ്ക് നിർദേശിക്കൂ"];
  }
  if (text.includes("index") || text.includes("pending")) {
    return ["Is this pending or not indexed?", "When is the next GSC day check?"];
  }
  return ["Re-check the publish gate", "Suggest internal links for this post"];
}

export function BlogAiAssistant() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const onBlogs = pathname.startsWith("/super-admin/blogs");
  const editorRoute =
    pathname === "/super-admin/blogs/new" || /^\/super-admin\/blogs\/[^/]+$/.test(pathname);
  const open = useRouterState({
    select: (s) => {
      const flag = (s.location.search as Record<string, unknown>)?.[BLOG_AI_OPEN_PARAM];
      return flag === 1 || flag === "1" || flag === true;
    },
  });

  const [locale, setLocale] = useState<BlogAiLocale>(() => loadPersisted().locale);
  const [messages, setMessages] = useState<ThreadMessage[]>(() => loadPersisted().messages);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewQuestion, setReviewQuestion] = useState("");
  const [streamReply, setStreamReply] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [pendingAsk, setPendingAsk] = useState<string | null>(null);
  const sendRef = useRef<(text: string) => Promise<void>>(async () => undefined);
  const listRef = useRef<HTMLDivElement>(null);
  const chatGenRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ locale, messages: messages.slice(-80) }));
  }, [locale, messages]);

  const setOpen = useCallback(
    (next: boolean) => {
      if (next === open) return;
      void navigate({
        to: pathname,
        search: (prev: Record<string, unknown>) => {
          const rest = { ...prev };
          delete rest[BLOG_AI_OPEN_PARAM];
          return next ? { ...rest, [BLOG_AI_OPEN_PARAM]: 1 } : rest;
        },
      } as never);
    },
    [navigate, open, pathname],
  );

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || busy) return;
      const userMsg: ThreadMessage = { id: uid(), role: "user", content };
      const history = [...messages, userMsg];
      const gen = chatGenRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setMessages(history);
      setDraft("");
      setReviewQuestion(content);
      setStreamReply("");
      setBusy(true);
      try {
        const res = await apiBlogAiChat(
          {
            messages: history
              .filter((m) => !m.failed)
              .map((m) => ({ role: m.role, content: m.content })),
            locale,
            context: {
              path: pathname,
              draft: readBlogAiDraft(),
            },
          },
          controller.signal,
          (text) => {
            if (chatGenRef.current === gen) setStreamReply(text);
          },
        );
        if (chatGenRef.current !== gen) return;
        setMessages((prev) => [
          ...prev,
          {
            id: uid(),
            role: "assistant",
            content: res.reply || (locale === "ml" ? "മറുപടി ലഭിച്ചില്ല." : "No reply returned."),
            pendingActions: res.pendingActions,
            navigations: res.navigations,
            model: res.model,
          },
        ]);
      } catch (err) {
        if (chatGenRef.current !== gen || controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "Blog AI is unavailable";
        toast.error(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: uid(),
            role: "assistant",
            failed: true,
            content:
              locale === "ml"
                ? `ക്ഷമിക്കണം — അഭ്യർത്ഥന പരാജയപ്പെട്ടു: ${msg}`
                : `Sorry — that request failed: ${msg}`,
          },
        ]);
      } finally {
        if (chatGenRef.current === gen) {
          setBusy(false);
          setReviewQuestion("");
          setStreamReply("");
        }
      }
    },
    [busy, locale, messages, pathname],
  );
  sendRef.current = send;

  useEffect(() => {
    const onAsk = (event: Event) => {
      const prompt = (event as CustomEvent<BlogAiAskDetail>).detail?.prompt?.trim();
      if (!prompt) return;
      setPendingAsk(prompt);
      setOpen(true);
    };
    window.addEventListener(BLOG_AI_ASK_EVENT, onAsk);
    return () => window.removeEventListener(BLOG_AI_ASK_EVENT, onAsk);
  }, [setOpen]);

  useEffect(() => {
    if (!open || busy || !pendingAsk) return;
    setPendingAsk(null);
    void sendRef.current(pendingAsk);
  }, [busy, open, pendingAsk]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy, open]);

  const rateReply = async (message: ThreadMessage, next: "up" | "down") => {
    const rating = message.rating === next ? null : next;
    const previous = message.rating ?? null;
    setMessages((prev) =>
      prev.map((row) => (row.id === message.id ? { ...row, rating, feedbackNote: undefined } : row)),
    );
    try {
      await apiBlogAiFeedback({
        messageId: message.id,
        rating,
        content: message.content.slice(0, 1000),
        locale,
        model: message.model,
      });
      const note =
        rating === "up"
          ? locale === "ml"
            ? "നന്ദി — ഫീഡ്‌ബാക്ക് രേഖപ്പെടുത്തി"
            : "Thanks — feedback saved"
          : rating === "down"
            ? locale === "ml"
              ? "ഫീഡ്‌ബാക്ക് രേഖപ്പെടുത്തി"
              : "Feedback noted"
            : locale === "ml"
              ? "ഫീഡ്‌ബാക്ക് മായ്ച്ചു"
              : "Feedback cleared";
      setMessages((prev) => prev.map((row) => (row.id === message.id ? { ...row, feedbackNote: note } : row)));
    } catch (err) {
      const note =
        err instanceof Error && err.message
          ? err.message
          : locale === "ml"
            ? "ഫീഡ്‌ബാക്ക് സേവ് ചെയ്യാനായില്ല"
            : "Could not save feedback";
      setMessages((prev) =>
        prev.map((row) => (row.id === message.id ? { ...row, rating: previous, feedbackNote: note } : row)),
      );
    }
  };

  const confirmAction = (messageId: string, action: BlogAiPendingAction) => {
    if (action.api !== "blog.editor.applyPatch") {
      toast.error(locale === "ml" ? "ഈ മാറ്റം അനുവദനീയമല്ല" : "That change is not allowed");
      return;
    }
    const patch = sanitizeBlogAiPatch(action.payload?.patch);
    if (!patch) {
      toast.error(locale === "ml" ? "അജ്ഞാത ഫീൽഡ് മാറ്റം" : "Unknown field in the proposed edit");
      return;
    }
    setConfirmingId(action.id);
    const applied = applyBlogAiPatch(patch);
    setConfirmingId(null);
    if (!applied) {
      toast.error(
        locale === "ml"
          ? "മാറ്റം ചേർക്കാൻ ബ്ലോഗ് എഡിറ്റർ തുറക്കുക"
          : "Open the blog editor to apply this change",
      );
      return;
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== messageId
          ? m
          : {
              ...m,
              pendingActions: m.pendingActions?.map((p) =>
                p.id === action.id ? { ...p, status: "confirmed" } : p,
              ),
            },
      ),
    );
    toast.success(
      locale === "ml"
        ? "എഡിറ്ററിൽ ചേർത്തു. സേവ് ബട്ടൺ ഉപയോഗിക്കുക."
        : "Applied in the editor. Use Save to keep it.",
    );
  };

  const go = (nav: BlogAiNavigation) => {
    if (!nav.to.startsWith("/super-admin/blogs")) {
      toast.error("That page is not available");
      return;
    }
    void navigate({ to: nav.to as never });
  };

  if (!onBlogs) return null;

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const chips = lastAssistant ? followUps(locale, lastAssistant.content) : [];
  const title = locale === "ml" ? "ബ്ലോഗ് AI" : "Blog AI";

  return (
    <>
      {open ? null : (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={title}
            className={cn(
              mobileFabAnchorClass,
              editorRoute
                ? "bottom-[calc(60px+5.4rem+env(safe-area-inset-bottom,0px))]"
                : mobileFabBottomClass,
              "grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white shadow-lg",
            )}
          >
            <Sparkles className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={title}
            className={cn(
              "fixed right-6 z-40 hidden h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white shadow-xl md:grid",
              editorRoute ? "bottom-24" : "bottom-6",
            )}
          >
            <Sparkles className="h-[22px] w-[22px]" />
          </button>
        </>
      )}

      {open
        ? createPortal(
            <div className="pointer-events-none fixed inset-0 z-[60]">
              <button
                type="button"
                aria-label="Close Blog AI"
                className="pointer-events-auto absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
                onClick={() => setOpen(false)}
              />
              <div
                role="dialog"
                aria-modal="true"
                className="pointer-events-auto absolute inset-x-3 bottom-[calc(60px+1rem+env(safe-area-inset-bottom,0px))] flex h-[min(82dvh,700px)] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-[#F4F7FA] shadow-[0_28px_90px_-28px_rgba(15,23,42,0.55)] md:inset-x-auto md:bottom-6 md:right-6 md:h-[min(78vh,740px)] md:w-[min(460px,calc(100vw-3rem))]"
              >
                <div className="h-[3px] shrink-0 bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#0F766E]" />
                <header className="flex items-center gap-2 border-b border-slate-200/80 bg-white/95 px-3.5 py-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#0F766E] text-white">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-slate-900">{title}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {locale === "ml"
                        ? "ബ്ലോഗും SEOയും · മാറ്റം സ്ഥിരീകരിച്ച ശേഷം മാത്രം"
                        : "Blog and SEO help · edits apply only after you verify"}
                    </p>
                  </div>
                  <div className="flex items-center rounded-lg bg-slate-100 p-0.5">
                    {(["en", "ml"] as const).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setLocale(code)}
                        className={cn(
                          "rounded-md px-2 py-1 text-[11px] font-semibold uppercase",
                          locale === code ? "bg-white text-[#0F766E] shadow-sm" : "text-slate-500",
                        )}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="New chat"
                    onClick={() => {
                      chatGenRef.current += 1;
                      abortRef.current?.abort();
                      abortRef.current = null;
                      setPendingAsk(null);
                      setMessages([]);
                      setBusy(false);
                      setReviewQuestion("");
                      setStreamReply("");
                    }}
                    className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setOpen(false)}
                    className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </header>

                <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
                  {messages.length === 0 ? (
                    <div className="space-y-3 pt-4">
                      <p className="text-center text-lg font-semibold text-slate-900">
                        {locale === "ml" ? "എങ്ങനെ സഹായിക്കാം?" : "How can I help today?"}
                      </p>
                      <p className="text-center text-sm text-slate-500">
                        {locale === "ml"
                          ? "ബ്ലോഗ്, പബ്ലിഷ് ഗേറ്റ്, ഇൻഡക്സിങ് സംശയങ്ങൾ ചോദിക്കൂ."
                          : "Ask about this post, the publish gate, indexing, or internal links."}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {TIPS[locale].map((tip) => (
                          <button
                            key={tip.label}
                            type="button"
                            onClick={() => void send(tip.prompt)}
                            disabled={busy}
                            className="rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-teal-300 disabled:opacity-50"
                          >
                            <p className="text-sm font-semibold text-slate-800">{tip.label}</p>
                            <p className="mt-1 text-[12px] text-slate-500">{tip.description}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={cn(
                          "max-w-[92%] rounded-2xl px-3 py-2 text-sm leading-relaxed",
                          m.role === "user"
                            ? "ml-auto bg-[#0F766E] text-white"
                            : "bg-white text-slate-800 shadow-sm",
                        )}
                      >
                        {m.role === "assistant" && !m.failed ? (
                          <BlogAiReply text={m.content} />
                        ) : (
                          <p className="whitespace-pre-wrap">{m.content}</p>
                        )}
                        {m.role === "assistant" && !m.failed ? (
                          <div className="mt-2 flex gap-1">
                            <button
                              type="button"
                              aria-label="Helpful"
                              aria-pressed={m.rating === "up"}
                              onClick={() => void rateReply(m, "up")}
                              className={cn(
                                "rounded-md p-1 hover:bg-slate-100",
                                m.rating === "up" ? "bg-[#0F766E]/10 text-[#0F766E]" : "text-slate-400",
                              )}
                            >
                              <ThumbsUp className={cn("h-3.5 w-3.5", m.rating === "up" && "fill-current")} />
                            </button>
                            <button
                              type="button"
                              aria-label="Not helpful"
                              aria-pressed={m.rating === "down"}
                              onClick={() => void rateReply(m, "down")}
                              className={cn(
                                "rounded-md p-1 hover:bg-slate-100",
                                m.rating === "down" ? "bg-rose-50 text-rose-600" : "text-slate-400",
                              )}
                            >
                              <ThumbsDown className={cn("h-3.5 w-3.5", m.rating === "down" && "fill-current")} />
                            </button>
                          </div>
                        ) : null}
                        {m.feedbackNote ? (
                          <p className="mt-1.5 text-[11px] font-medium text-[#0F766E]">{m.feedbackNote}</p>
                        ) : null}
                        {m.navigations?.map((nav) => (
                          <button
                            key={nav.to}
                            type="button"
                            onClick={() => go(nav)}
                            className="mt-3 mr-2 rounded-full bg-[#0F766E] px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            {nav.label || nav.to}
                          </button>
                        ))}
                        {m.pendingActions
                          ?.filter((a) => a.status === "pending_confirmation")
                          .map((action) => (
                            <div
                              key={action.id}
                              className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[12px] text-amber-950"
                            >
                              <p className="font-semibold">{action.summary}</p>
                              <pre className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap text-[11px]">
                                {JSON.stringify(action.payload?.patch ?? {}, null, 2)}
                              </pre>
                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  disabled={confirmingId === action.id}
                                  onClick={() => confirmAction(m.id, action)}
                                  className="rounded-full bg-[#0F766E] px-3 py-1 text-[11px] font-semibold text-white"
                                >
                                  {locale === "ml" ? "സ്ഥിരീകരിക്കുക" : "Verify & Confirm"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMessages((prev) =>
                                      prev.map((row) =>
                                        row.id !== m.id
                                          ? row
                                          : {
                                              ...row,
                                              pendingActions: row.pendingActions?.map((p) =>
                                                p.id === action.id
                                                  ? { ...p, status: "dismissed" }
                                                  : p,
                                              ),
                                            },
                                      ),
                                    )
                                  }
                                  className="rounded-full border border-amber-300 px-3 py-1 text-[11px] font-semibold"
                                >
                                  {locale === "ml" ? "ഒഴിവാക്കുക" : "Dismiss"}
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    ))
                  )}
                  {busy && streamReply ? (
                    <div className="max-w-[92%] rounded-2xl bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 shadow-sm">
                      <BlogAiReply text={streamReply} />
                    </div>
                  ) : null}
                  {busy && !streamReply ? <BlogAiReviewStatus locale={locale} question={reviewQuestion} /> : null}
                  {chips.length > 0 && !busy ? (
                    <div className="flex flex-wrap gap-1.5">
                      {chips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void send(chip)}
                          className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <form
                  className="border-t border-slate-200 bg-white px-3 py-2.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send(draft);
                  }}
                >
                  <div className="flex items-end gap-2">
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={2}
                      placeholder={
                        locale === "ml"
                          ? "ബ്ലോഗ് അല്ലെങ്കിൽ SEO സംശയം ചോദിക്കൂ…"
                          : "Ask about this blog or SEO…"
                      }
                      className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-400"
                    />
                    <button
                      type="submit"
                      disabled={busy || !draft.trim()}
                      className="grid h-10 w-10 place-items-center rounded-full bg-[#0F766E] text-white disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-center text-[10px] text-slate-400">
                    {locale === "ml"
                      ? "മാറ്റം എഡിറ്ററിൽ ചേരുന്നത് സ്ഥിരീകരിച്ച ശേഷം · Enter അയയ്ക്കാൻ"
                      : "Edits apply in the editor only after you verify · Enter to send"}
                  </p>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function BlogAiAskButton({ prompt, label }: { prompt: string; label?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        window.dispatchEvent(
          new CustomEvent<BlogAiAskDetail>(BLOG_AI_ASK_EVENT, {
            detail: { prompt },
          }),
        );
      }}
      className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]"
    >
      <Sparkles className="h-3 w-3" />
      {label || "Ask Blog AI"}
    </button>
  );
}