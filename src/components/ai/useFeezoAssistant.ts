import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
  apiAiChat,
  type FeezoChatMessage,
  type FeezoLocale,
  type FeezoNavigation,
  type FeezoPageContext,
  type FeezoPendingAction,
  type FeezoUiBlock,
} from "@/lib/api/ai";
import { buildLocalFeezoReply } from "@/lib/ai-local-reply";
import { normalizeFeezoNavigation } from "@/lib/ai-navigation";
import { isStaffSelfPortalSession, sessionHasAnyFinance, useAuth } from "@/lib/auth";
import { FEEZO_ASK_EVENT, FEEZO_OPEN_PARAM, type FeezoAskDetail } from "@/lib/feezo-ai-bridge";
import { canUseHelpAccess } from "@/lib/help/access";
import { buildOfflineHelpReply } from "@/lib/help/ai-fallback";
import { HELP_GUIDES } from "@/lib/help/guides";
import {
  apiCreateDisbursement,
  apiCreateFeeBreak,
  apiCreatePayment,
  apiDeleteStaff,
  apiDeleteStudent,
  apiUpsertStaff,
  apiUpsertStudent,
} from "@/lib/api/records";
import { apiSaveSchoolDetails, apiSyncThemeSettings } from "@/lib/api/settings";
import { buildStudentFeeStatement } from "@/lib/student-fees";
import { isStaffSalaryWithinMax, staffSalaryLimits } from "@/lib/staff-salary";
import { formatMoney } from "@/lib/money";
import { useTenantStore, type Payment, type Staff, type Student } from "@/lib/tenant-store";

function staffSalaryAiError(
  staff: Pick<Staff, "basicSalary" | "additionalAllowances">,
): string | null {
  const limits = staffSalaryLimits();
  const basic = Math.max(0, Math.round(Number(staff.basicSalary) || 0));
  const allowances = Math.max(0, Math.round(Number(staff.additionalAllowances) || 0));
  if (isStaffSalaryWithinMax(basic) && isStaffSalaryWithinMax(allowances)) return null;
  return `Salary cannot exceed ${formatMoney(limits.max)}. Check for extra digits.`;
}

export type FeezoThreadMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks?: FeezoUiBlock[];
  pendingActions?: FeezoPendingAction[];
  navigations?: FeezoNavigation[];
  model?: string;
};

const STORAGE_KEY = "feezo.ai.thread.v1";

const FEE_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function uid() {
  return `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toHistory(messages: FeezoThreadMessage[]): FeezoChatMessage[] {
  return messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role, content: m.content }));
}

function normalizeFeePeriod(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const lower = raw.trim().toLowerCase();
  for (const month of FEE_MONTHS) {
    const full = month.toLowerCase();
    if (lower === full || lower.includes(full)) return month;
  }
  const aliases: Record<string, (typeof FEE_MONTHS)[number]> = {
    jan: "January",
    feb: "February",
    mar: "March",
    apr: "April",
    jun: "June",
    jul: "July",
    aug: "August",
    sep: "September",
    sept: "September",
    oct: "October",
    nov: "November",
    dec: "December",
  };
  for (const [alias, month] of Object.entries(aliases)) {
    if (lower === alias || new RegExp(`\\b${alias}\\b`).test(lower)) return month;
  }
  return undefined;
}

function loadPersisted(): { locale: FeezoLocale; messages: FeezoThreadMessage[] } {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { locale: "en", messages: [] };
    const parsed = JSON.parse(raw) as {
      locale?: string;
      messages?: FeezoThreadMessage[];
    };
    const locale: FeezoLocale = parsed.locale === "ml" ? "ml" : "en";
    const messages = Array.isArray(parsed.messages) ? parsed.messages.slice(-80) : [];
    return { locale, messages };
  } catch {
    return { locale: "en", messages: [] };
  }
}

function persistThread(locale: FeezoLocale, messages: FeezoThreadMessage[]) {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        locale,
        messages: messages.slice(-80).map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          blocks: m.blocks,
          pendingActions: m.pendingActions?.filter((p) => p.status === "pending_confirmation"),
          navigations: m.navigations,
          model: m.model,
        })),
      }),
    );
  } catch {
    /* quota / private mode */
  }
}

function pageContextFrom(path: string | undefined): FeezoPageContext | undefined {
  if (!path || !path.startsWith("/tenant")) return undefined;
  const q = path.indexOf("?");
  const guide =
    path.startsWith("/tenant/support") && q >= 0
      ? new URLSearchParams(path.slice(q + 1)).get("guide") || undefined
      : undefined;
  return { path: path.slice(0, 160), guide };
}

function isFinanceNavigation(nav: { to?: string; search?: Record<string, unknown> }): boolean {
  const to = String(nav.to || "");
  if (to.startsWith("/tenant/finance")) return true;
  const tab = String(nav.search?.tab || "").toLowerCase();
  return (
    tab === "receive" ||
    tab === "make" ||
    tab === "fees" ||
    tab === "salary" ||
    tab === "ledger" ||
    tab === "daybook"
  );
}

function isFinancePendingAction(action: FeezoPendingAction): boolean {
  const type = String(action.type || "").toLowerCase();
  const api = String(action.api || "").toLowerCase();
  return (
    type.includes("payment") ||
    type.includes("disbursement") ||
    type.includes("fee_break") ||
    type.includes("fee-break") ||
    api.includes("payment") ||
    api.includes("disbursement")
  );
}

export function useFeezoAssistant() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const staffPortal = isStaffSelfPortalSession(session);
  const canFinance = sessionHasAnyFinance(session);
  const helpGuides = useMemo(
    () => HELP_GUIDES.filter((g) => canUseHelpAccess(session, g.access)),
    [session],
  );
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const open = useRouterState({
    select: (s) => {
      const flag = (s.location.search as Record<string, unknown>)?.[FEEZO_OPEN_PARAM];
      return flag === 1 || flag === "1" || flag === true;
    },
  });

  const {
    academicYear,
    students,
    activeStudents,
    hydrated: rosterReady,
    payments,
    setStudents,
    setStaff,
    setPayments,
    classes,
    feeTerms,
    transportRoutes,
    studentFeeBreaks,
    prepareAcademicYearForReceipt,
    revealAcademicYearForReceipt,
  } = useTenantStore();

  const [locale, setLocaleState] = useState<FeezoLocale>(() => loadPersisted().locale);
  const [messages, setMessages] = useState<FeezoThreadMessage[]>(() => loadPersisted().messages);
  const [busy, setBusy] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    persistThread(locale, messages);
  }, [locale, messages]);

  const setLocale = useCallback((next: FeezoLocale) => {
    setLocaleState(next);
  }, []);

  const setOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const want = typeof next === "function" ? next(open) : next;
      if (want === open) return;

      // The panel overlays the current page via `?ai=1`, so the page behind stays mounted.
      void navigate({
        to: pathname,
        search: (prev: Record<string, unknown>) => {
          const rest = { ...prev };
          delete rest[FEEZO_OPEN_PARAM];
          return want ? { ...rest, [FEEZO_OPEN_PARAM]: 1 } : rest;
        },
      } as never);
    },
    [navigate, open, pathname],
  );

  const applyNavigation = useCallback(
    (nav: FeezoNavigation) => {
      const normalized = normalizeFeezoNavigation(nav);
      if (!normalized) {
        toast.error(
          locale === "ml" ? "ഈ പേജ് തുറക്കാൻ കഴിയില്ല" : "That page link is not available",
        );
        return;
      }
      if (normalized.to === "/tenant/ai") {
        setOpen(true);
        return;
      }

      // Navigating without `?ai=1` closes the panel so the destination is visible;
      // chat stays in sessionStorage.
      void navigate({
        to: normalized.to,
        search: normalized.search,
      } as never);
    },
    [locale, navigate, setOpen],
  );

  const send = useCallback(
    async (text: string, opts?: { historyBase?: FeezoThreadMessage[]; skipLocal?: boolean }) => {
      const trimmed = text.trim();
      if (!trimmed || busy) return;

      const base = opts?.historyBase ?? messages;
      const userMsg: FeezoThreadMessage = {
        id: uid(),
        role: "user",
        content: trimmed,
      };
      const next = [...base, userMsg];
      setMessages(next);

      const local = opts?.skipLocal
        ? null
        : buildLocalFeezoReply({
            query: trimmed,
            locale,
            students: activeStudents,
            helpGuides,
            session,
            staffPortal,
            canFinance,
            rosterReady,
          });
      if (local) {
        setMessages((prev) => [
          ...prev,
          {
            id: uid(),
            role: "assistant",
            content: local.content,
            blocks: local.blocks,
            navigations: local.navigations,
            model: local.model,
          },
        ]);
        return;
      }

      setBusy(true);

      try {
        const pageCtx = pageContextFrom(`${pathname}${searchStr || ""}`);
        const res = await apiAiChat({
          messages: toHistory(next),
          locale,
          context: {
            ...pageCtx,
            audience: staffPortal ? "teacher" : "admin",
          },
        });

        const guideIds = new Set(helpGuides.map((g) => g.id));
        const isAllowedNav = (nav: { to?: string; search?: Record<string, unknown> }) => {
          if (
            nav.to === "/tenant/support" &&
            nav.search?.guide &&
            !guideIds.has(String(nav.search.guide))
          ) {
            return false;
          }
          if ((staffPortal || !canFinance) && isFinanceNavigation(nav)) return false;
          return true;
        };
        const assistant: FeezoThreadMessage = {
          id: uid(),
          role: "assistant",
          content: res.reply,
          blocks: res.blocks.map((b) =>
            b.type === "buttons" ? { ...b, items: b.items.filter(isAllowedNav) } : b,
          ),
          pendingActions: res.pendingActions.filter(
            (a) => !((staffPortal || !canFinance) && isFinancePendingAction(a)),
          ),
          navigations: res.navigations.filter(isAllowedNav),
          model: res.model,
        };
        setMessages((prev) => [...prev, assistant]);
        // Keep chat open with View button / profile card — user taps View to open.
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Feezo request failed";
        const offline = buildOfflineHelpReply(trimmed, helpGuides, locale, session);
        if (offline) {
          setMessages((prev) => [
            ...prev,
            {
              id: uid(),
              role: "assistant",
              content: offline.content,
              navigations: offline.navigations,
              model: "help-centre",
            },
          ]);
          return;
        }
        toast.error(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: uid(),
            role: "assistant",
            content:
              locale === "ml"
                ? `ക്ഷമിക്കണം — അഭ്യർത്ഥന പരാജയപ്പെട്ടു: ${msg}`
                : `Sorry — that request failed: ${msg}`,
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [
      activeStudents,
      busy,
      rosterReady,
      canFinance,
      helpGuides,
      locale,
      messages,
      pathname,
      searchStr,
      session,
      staffPortal,
    ],
  );

  const [pendingAsk, setPendingAsk] = useState<string | null>(null);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  useEffect(() => {
    const onAsk = (event: Event) => {
      const prompt = (event as CustomEvent<FeezoAskDetail>).detail?.prompt?.trim();
      if (!prompt) return;
      setPendingAsk(prompt);
      setOpen(true);
    };
    window.addEventListener(FEEZO_ASK_EVENT, onAsk);
    return () => window.removeEventListener(FEEZO_ASK_EVENT, onAsk);
  }, [setOpen]);

  useEffect(() => {
    if (!open || busy || !pendingAsk) return;
    setPendingAsk(null);
    void sendRef.current(pendingAsk);
  }, [busy, open, pendingAsk]);

  const confirmAction = useCallback(
    async (action: FeezoPendingAction) => {
      setConfirmingId(action.id);
      try {
        switch (action.api) {
          case "students.create": {
            const saved = await apiUpsertStudent(action.payload as unknown as Student, {
              createOnly: true,
            });
            setStudents((prev) => {
              const id = saved.id;
              if (prev.some((s) => s.id === id)) {
                return prev.map((s) => (s.id === id ? saved : s));
              }
              return [saved, ...prev];
            });
            break;
          }
          case "students.update": {
            const saved = await apiUpsertStudent(action.payload as unknown as Student);
            setStudents((prev) => prev.map((s) => (s.id === saved.id ? { ...s, ...saved } : s)));
            break;
          }
          case "students.delete": {
            const id = String(action.payload.id ?? "");
            await apiDeleteStudent(id, { hard: Boolean(action.payload.hard) });
            setStudents((prev) => prev.filter((s) => s.id !== id));
            break;
          }
          case "staff.create": {
            const payload = action.payload as unknown as Staff;
            const salaryError = staffSalaryAiError(payload);
            if (salaryError) throw new Error(salaryError);
            const saved = await apiUpsertStaff(payload, {
              createOnly: true,
            });
            setStaff((prev) => {
              if (prev.some((s) => s.id === saved.id)) {
                return prev.map((s) => (s.id === saved.id ? saved : s));
              }
              return [saved, ...prev];
            });
            break;
          }
          case "staff.update": {
            const payload = action.payload as unknown as Staff;
            const salaryError = staffSalaryAiError(payload);
            if (salaryError) throw new Error(salaryError);
            const saved = await apiUpsertStaff(payload);
            setStaff((prev) => prev.map((s) => (s.id === saved.id ? { ...s, ...saved } : s)));
            break;
          }
          case "staff.delete": {
            const id = String(action.payload.id ?? "");
            await apiDeleteStaff(id, { hard: Boolean(action.payload.hard) });
            setStaff((prev) => prev.filter((s) => s.id !== id));
            break;
          }
          case "finance.payments.create": {
            const payload = { ...action.payload } as Record<string, unknown>;
            const studentId = payload.studentId ? String(payload.studentId) : undefined;
            const reduceDue =
              payload.reduceDue !== false && Boolean(studentId || payload.reduceDue);
            delete payload.reduceDue;
            delete payload.studentId;

            if (!payload.time) payload.time = new Date().toISOString();
            const receiptYear = prepareAcademicYearForReceipt(String(payload.time));
            if (!receiptYear.ok) {
              throw new Error(receiptYear.reason);
            }
            payload.academicYear = receiptYear.year;
            const student = studentId ? students.find((s) => s.id === studentId) : undefined;
            if (student) {
              if (!payload.name) payload.name = student.name;
              if (!payload.className) payload.className = student.cls;
            }
            const period =
              normalizeFeePeriod(payload.feePeriod) ||
              normalizeFeePeriod(payload.feeMonth) ||
              normalizeFeePeriod(payload.narration) ||
              normalizeFeePeriod(action.summary);
            if (period) {
              payload.feePeriod = period;
              payload.feeMonth = period;
              if (!payload.feePeriodKind) payload.feePeriodKind = "month";
              if (!payload.narration) payload.narration = `${period} fee`;
            }
            if (!payload.cat || String(payload.cat).toLowerCase() === "fees") {
              payload.cat = "Tuition Fee";
            }
            if (!payload.payerType) payload.payerType = "student";
            if (!payload.mode) payload.mode = "Cash";
            const amount = Number(payload.amount);
            if (!Number.isFinite(amount) || amount < 1) {
              throw new Error("Payment amount is missing — ask Feezo to record the amount again");
            }

            const saved = await apiCreatePayment(payload as unknown as Payment, {
              reduceDue,
              studentId,
            });

            const paymentsAfter = [saved, ...payments.filter((p) => p.id !== saved.id)];
            setPayments(paymentsAfter);
            revealAcademicYearForReceipt(String(saved.academicYear || receiptYear.year));

            if (studentId) {
              const selected = students.find((s) => s.id === studentId) ?? student;
              if (selected) {
                const liveDue = buildStudentFeeStatement({
                  student: selected,
                  payments: paymentsAfter,
                  classes,
                  feeTerms,
                  transportRoutes,
                  academicYear: String(saved.academicYear || academicYear),
                  feeBreaks: studentFeeBreaks,
                }).totalDue;
                setStudents((stuPrev) =>
                  stuPrev.map((s) => (s.id === studentId ? { ...s, due: liveDue } : s)),
                );
              } else if (reduceDue) {
                setStudents((stuPrev) =>
                  stuPrev.map((s) =>
                    s.id === studentId
                      ? { ...s, due: Math.max(0, (s.due || 0) - saved.amount) }
                      : s,
                  ),
                );
              }
            }
            break;
          }
          case "finance.disbursements.create":
            await apiCreateDisbursement(action.payload as never);
            break;
          case "finance.feeBreaks.create":
            await apiCreateFeeBreak(action.payload as never);
            break;
          case "settings.school": {
            const body = (action.payload.payload ?? action.payload) as never;
            await apiSaveSchoolDetails(body);
            break;
          }
          case "settings.theme": {
            const body = (action.payload.payload ?? action.payload) as never;
            await apiSyncThemeSettings(body);
            break;
          }
          default:
            if (action.api.startsWith("settings.")) {
              throw new Error(
                `Open Settings to apply “${action.summary}” manually, or ask Feezo for school/theme only.`,
              );
            }
            throw new Error(`Unsupported action: ${action.api}`);
        }

        toast.success(
          locale === "ml" ? "സ്ഥിരീകരിച്ചു — മാറ്റം സേവ് ചെയ്തു" : "Confirmed — change saved",
        );
        setMessages((prev) =>
          prev.map((m) => ({
            ...m,
            pendingActions: m.pendingActions?.map((pa) =>
              pa.id === action.id ? { ...pa, status: "confirmed" } : pa,
            ),
          })),
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not confirm action");
      } finally {
        setConfirmingId(null);
      }
    },
    [
      academicYear,
      classes,
      feeTerms,
      locale,
      payments,
      prepareAcademicYearForReceipt,
      revealAcademicYearForReceipt,
      setPayments,
      setStaff,
      setStudents,
      studentFeeBreaks,
      students,
      transportRoutes,
    ],
  );

  const dismissAction = useCallback((actionId: string) => {
    setMessages((prev) =>
      prev.map((m) => ({
        ...m,
        pendingActions: m.pendingActions?.map((pa) =>
          pa.id === actionId ? { ...pa, status: "dismissed" } : pa,
        ),
      })),
    );
  }, []);

  const newChat = useCallback(() => {
    setMessages([]);
    setConfirmingId(null);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ locale, messages: [] }));
    } catch {
      // ignore
    }
  }, [locale]);

  const regenerate = useCallback(
    async (assistantMessageId: string) => {
      if (busy) return;
      const idx = messages.findIndex((m) => m.id === assistantMessageId);
      if (idx < 0) return;
      let userIdx = -1;
      for (let i = idx - 1; i >= 0; i--) {
        if (messages[i]?.role === "user") {
          userIdx = i;
          break;
        }
      }
      if (userIdx < 0) return;
      const prompt = messages[userIdx]?.content?.trim();
      if (!prompt) return;
      await send(prompt, { historyBase: messages.slice(0, userIdx), skipLocal: true });
    },
    [busy, messages, send],
  );

  return {
    open,
    setOpen,
    locale,
    setLocale,
    messages,
    busy,
    confirmingId,
    send,
    applyNavigation,
    confirmAction,
    dismissAction,
    newChat,
    regenerate,
  };
}
