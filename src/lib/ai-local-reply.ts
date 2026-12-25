import type { FeezoLocale, FeezoNavigation, FeezoUiBlock } from "@/lib/api/ai";
import type { Session } from "@/lib/auth";
import { guideForSession } from "@/lib/help/access";
import type { HelpGuide } from "@/lib/help/guides";
import { expandHelpQuery, scoreHelpGuide, searchHelp, tokenizeHelpQuery } from "@/lib/help/search";
import { formatMoney } from "@/lib/money";
import type { Student } from "@/lib/tenant-store";

export type LocalFeezoReply = {
  content: string;
  blocks?: FeezoUiBlock[];
  navigations: FeezoNavigation[];
  model: string;
};

type LocalReplyInput = {
  query: string;
  locale: FeezoLocale;
  students: readonly Student[];
  helpGuides: HelpGuide[];
  session?: Session | null;
  staffPortal?: boolean;
  canFinance?: boolean;
  /** False while the campus roster is still hydrating — skip student answers then. */
  rosterReady?: boolean;
};

const WRITE_INTENT =
  /\b(create|add|admit|update|edit|delete|remove|record|collect|receive|pay now|mark|save|propose)\b|ചേർക്ക|അഡ്മിറ്റ്|ഡിലീറ്റ്|മായ്ക്ക|രേഖപ്പെടുത്ത|സ്വീകരിക്ക/i;

const HOWTO_INTENT =
  /\b(how(?!\s+(?:many|much))|where|what is|setup|set up|enable|configure|steps?)\b|എങ്ങനെ|എങ്ങിനെ|എവിടെ|സെറ്റപ്പ്|ഓൺ ചെയ്യ|ചേർക്കാം|ചെയ്യാം|ചെയ്യുന്നത്/i;

const LOOKUP_INTENT =
  /\b(find|search|open|show|who is|profile|phone|admission|student)\b|കണ്ടെത്ത|തുറക്ക|കാണിക്ക|വിദ്യാർത്ഥി|ഫോൺ/i;

const OVERDUE_INTENT =
  /\b(overdue|outstanding|pending fees?|fee due|dues?)\b|കുടിശ്ശിക|ബാക്കി ഫീസ്/i;

const ML_GUIDE_HINTS: Array<{ id: string; needles: string[] }> = [
  { id: "parent-pay", needles: ["ഓൺലൈൻ ഫീസ്", "ഓൺലൈൻ പേയ്മെന്റ്", "ക്യാഷ്ഫ്രീ", "parent pay"] },
  {
    id: "receive-payment",
    needles: [
      "പേയ്മെന്റ്",
      "പെയ്മെന്റ്",
      "ഫീസ് വാങ്ങ",
      "ഫീസ് സ്വീകര",
      "രസീത്",
      "രക്ഷിതാവിന്റെ പേയ്മെന്റ്",
      "രക്ഷിതാവ് പേയ്മെന്റ്",
      "പേരന്റ് പേയ്മെന്റ്",
    ],
  },
  { id: "admit-student", needles: ["വിദ്യാർത്ഥിയെ ചേർ", "അഡ്മിഷൻ", "പുതിയ വിദ്യാർത്ഥി"] },
  { id: "student-profile", needles: ["പ്രൊഫൈൽ", "വിദ്യാർത്ഥി വിവര"] },
  { id: "student-attendance", needles: ["അറ്റൻഡൻസ്", "ഹാജർ"] },
  { id: "fees-report", needles: ["കുടിശ്ശിക റിപ്പോർട്ട്", "ഫീസ് റിപ്പോർട്ട്"] },
];

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function liveStudents(students: readonly Student[]): Student[] {
  return students.filter((s) => !s.deletedAt);
}

function studentHay(student: Student): string {
  return [
    student.name,
    student.id,
    student.admissionNumber,
    student.guardian,
    student.phone,
    student.cls,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function profileNav(student: Student, locale: FeezoLocale): FeezoNavigation {
  return {
    to: "/tenant/students",
    search: { id: student.id },
    label: locale === "ml" ? `${student.name} കാണുക` : `View ${student.name}`,
  };
}

function studentCard(student: Student, locale: FeezoLocale): FeezoUiBlock {
  const due = Math.max(0, Math.round(Number(student.due) || 0));
  return {
    type: "cards",
    items: [
      {
        title: student.name,
        subtitle: [student.cls, student.guardian].filter(Boolean).join(" · "),
        value:
          due > 0
            ? locale === "ml"
              ? `കുടിശ്ശിക ${formatMoney(due)}`
              : `Due ${formatMoney(due)}`
            : locale === "ml"
              ? "കുടിശ്ശികയില്ല"
              : "No fee due",
      },
    ],
  };
}

function matchStudents(query: string, students: Student[]): Student[] {
  const q = query.trim().toLowerCase();
  const digits = digitsOnly(query);
  const idMatch = q.match(/\bstu[- ]?\d+\b/i);
  const hits = students.filter((student) => {
    if (
      idMatch &&
      student.id.toLowerCase().replace(/\s/g, "") === idMatch[0].toLowerCase().replace(/\s/g, "")
    ) {
      return true;
    }
    if (digits.length >= 10) {
      const phone = digitsOnly(student.phone ?? "");
      if (phone.endsWith(digits.slice(-10)) || digits.endsWith(phone.slice(-10))) return true;
    }
    if (student.admissionNumber && q.includes(student.admissionNumber.toLowerCase())) return true;
    if (student.id && q.includes(student.id.toLowerCase())) return true;
    const name = student.name.trim().toLowerCase();
    if (name.length >= 3 && (q.includes(name) || name.includes(q))) return true;
    return false;
  });
  if (hits.length > 0) return hits.slice(0, 8);

  const tokens = q
    .split(/[^\p{L}\p{N}]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !/^(find|search|open|show|student|please|the|for)$/i.test(t));
  if (tokens.length === 0) return [];
  return students
    .filter((student) => tokens.every((token) => studentHay(student).includes(token)))
    .slice(0, 8);
}

function overdueReply(students: Student[], locale: FeezoLocale): LocalFeezoReply {
  const overdue = students
    .filter((s) => (Number(s.due) || 0) > 0 && s.active !== false)
    .sort((a, b) => (Number(b.due) || 0) - (Number(a.due) || 0));
  const top = overdue.slice(0, 12);
  const total = overdue.reduce((sum, s) => sum + Math.max(0, Math.round(Number(s.due) || 0)), 0);
  const nav: FeezoNavigation = {
    to: "/tenant/finance",
    search: { tab: "fees" },
    label: locale === "ml" ? "ഫീസ് റിപ്പോർട്ട് തുറക്കുക" : "Open Fees Report",
  };
  if (overdue.length === 0) {
    return {
      content:
        locale === "ml"
          ? "ഇപ്പോൾ കുടിശ്ശികയുള്ള വിദ്യാർത്ഥികളില്ല."
          : "No students currently have overdue fees.",
      navigations: [nav],
      model: "local-roster",
    };
  }
  return {
    content:
      locale === "ml"
        ? `${overdue.length} വിദ്യാർത്ഥികൾക്ക് കുടിശ്ശികയുണ്ട് · ആകെ ${formatMoney(total)}.`
        : `${overdue.length} student${overdue.length === 1 ? " has" : "s have"} overdue fees · ${formatMoney(total)} outstanding.`,
    blocks: [
      {
        type: "table",
        title: locale === "ml" ? "കുടിശ്ശിക" : "Overdue fees",
        columns:
          locale === "ml" ? ["വിദ്യാർത്ഥി", "ക്ലാസ്", "കുടിശ്ശിക"] : ["Student", "Class", "Due"],
        rows: top.map((s) => [s.name, s.cls || "—", Math.round(Number(s.due) || 0)]),
      },
    ],
    navigations: [nav],
    model: "local-roster",
  };
}

function lookupReply(matches: Student[], locale: FeezoLocale): LocalFeezoReply {
  if (matches.length === 1) {
    const student = matches[0]!;
    return {
      content:
        locale === "ml"
          ? `കണ്ടെത്തി: **${student.name}** (${student.cls || student.id}). പ്രൊഫൈൽ തുറക്കാൻ View അമർത്തുക.`
          : `Found **${student.name}** (${student.cls || student.id}). Tap View to open the profile.`,
      blocks: [studentCard(student, locale)],
      navigations: [profileNav(student, locale)],
      model: "local-roster",
    };
  }
  return {
    content:
      locale === "ml"
        ? `${matches.length} വിദ്യാർത്ഥികളെ കണ്ടെത്തി. പ്രൊഫൈൽ തുറക്കാൻ ഒരാളെ തിരഞ്ഞെടുക്കുക.`
        : `Found ${matches.length} matching students. Pick one to open the profile.`,
    blocks: [
      {
        type: "table",
        columns: locale === "ml" ? ["വിദ്യാർത്ഥി", "ക്ലാസ്", "ID"] : ["Student", "Class", "ID"],
        rows: matches.map((s) => [s.name, s.cls || "—", s.id]),
      },
    ],
    navigations: matches.slice(0, 4).map((s) => profileNav(s, locale)),
    model: "local-roster",
  };
}

function helpReply(
  query: string,
  guides: HelpGuide[],
  locale: FeezoLocale,
  session?: Session | null,
): LocalFeezoReply | null {
  const onlinePay = /parent\s*pay|ഓൺലൈൻ|ക്യാഷ്ഫ്രീ|പേരന്റ്\s*പേ(?!യ)/i.test(query);
  const hinted = onlinePay
    ? { id: "parent-pay" }
    : ML_GUIDE_HINTS.find((hint) => hint.needles.some((n) => query.includes(n)));
  const hintedGuide = hinted ? guides.find((g) => g.id === hinted.id) : undefined;

  const searchQuery = expandHelpQuery(query);
  const { guides: hits } = searchHelp(searchQuery, guides, { loose: true });
  const tokens = tokenizeHelpQuery(searchQuery);
  const ranked = (
    hintedGuide ? [hintedGuide, ...hits.filter((g) => g.id !== hintedGuide.id)] : hits
  ).slice(0, 3);
  const topHit = ranked[0];
  if (!topHit) return null;
  const score =
    hintedGuide && topHit.id === hintedGuide.id ? 12 : scoreHelpGuide(topHit, tokens, true);
  if (!hintedGuide && score < 8) return null;

  const top = session !== undefined ? guideForSession(topHit, session) : topHit;
  const lines: string[] = [
    locale === "ml" ? "സഹായ ഗൈഡിൽ നിന്നുള്ള ഘട്ടങ്ങൾ:" : "Here are the steps:",
    "",
    `**${top.title}**`,
    top.summary,
    "",
  ];
  top.steps.forEach((step, i) => {
    lines.push(`${i + 1}. **${step.title}**: ${step.body}`);
  });
  if (top.warning) lines.push("", `> ${top.warning}`);

  const navigations: FeezoNavigation[] = [
    {
      to: "/tenant/support",
      search: { guide: top.id },
      label: `${locale === "ml" ? "ഗൈഡ് തുറക്കുക" : "Open guide"}: ${top.title}`,
    },
  ];
  if (top.openTo) {
    const [to, qs] = top.openTo.href.split("?");
    const search: Record<string, string> = {};
    new URLSearchParams(qs ?? "").forEach((v, k) => {
      search[k] = v;
    });
    navigations.push({ to: to ?? top.openTo.href, search, label: top.openTo.label });
  }
  return { content: lines.join("\n"), navigations, model: "help-centre" };
}

/**
 * Instant answers from the hydrated roster + help guides.
 * Students-page questions should not wait on a multi-round model call.
 */
export function buildLocalFeezoReply(input: LocalReplyInput): LocalFeezoReply | null {
  const query = input.query.trim();
  if (!query) return null;
  if (WRITE_INTENT.test(query) && !HOWTO_INTENT.test(query)) return null;

  const students = liveStudents(input.students);
  const howTo = HOWTO_INTENT.test(query);
  const lookup = LOOKUP_INTENT.test(query);
  const overdue = OVERDUE_INTENT.test(query);
  const rosterReady = input.rosterReady !== false;

  if (rosterReady && overdue && !howTo && !input.staffPortal && input.canFinance !== false) {
    return overdueReply(students, input.locale);
  }

  if (rosterReady && (lookup || digitsOnly(query).length >= 10 || /\bstu[- ]?\d+\b/i.test(query))) {
    const matches = matchStudents(query, students);
    if (matches.length > 0) return lookupReply(matches, input.locale);
  }

  if (
    howTo ||
    query.toLowerCase().includes("parent pay") ||
    /പേയ്മെന്റ്|പെയ്മെന്റ്|ഫീസ്/.test(query)
  ) {
    return helpReply(query, input.helpGuides, input.locale, input.session);
  }

  return null;
}
