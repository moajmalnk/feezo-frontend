import { HELP_GLOSSARY, type GlossaryTerm } from "@/lib/help/glossary";
import { HELP_FAQS, type HelpFaq, type HelpGuide } from "@/lib/help/guides";

function normalize(text: string) {
  return text.toLowerCase().normalize("NFKD");
}

/**
 * Help guides are written in English. Malayalam questions otherwise tokenize to
 * nothing (`tokenizeHelpQuery` keeps a–z only), so Feezo waits on the model.
 */
const MALAYALAM_HELP_ALIASES: Array<[RegExp, string]> = [
  [/എങ്ങനെ|എങ്ങിനെ/, "how"],
  [/എവിടെ/, "where"],
  [/പേയ്മെന്റ്|പെയ്മെന്റ്|പേയ്മെന്റ|പെയ്മെന്റ/, "payment"],
  [/ഫീസ്|ഫീസ/, "fee"],
  [/രസീത്|രസീതി/, "receipt"],
  [/രക്ഷിതാവ്|രക്ഷിതാവിന്റെ|രക്ഷാകർത്താവ്|രക്ഷിതാക്കൾ/, "parent guardian"],
  [/പേരന്റ്\s*പേ(?!യ)/, "parent pay online"],
  [/പേരന്റ്/, "parent"],
  [/ഓൺലൈൻ|ഓണ്‍ലൈൻ|ഓൺ ലൈൻ/, "online"],
  [/ക്യാഷ്ഫ്രീ|ക്യാഷ് ഫ്രീ/, "cashfree"],
  [/സ്വീകരിക്ക|വാങ്ങി|കളക്ട്|കളക്ഷൻ/, "receive collect"],
  [/ചേർക്ക|ആഡ്|ചേർക്കാം|ചേർക്കുക/, "add"],
  [/വിദ്യാർത്ഥി|സ്റ്റുഡന്റ്/, "student"],
  [/അഡ്മിഷൻ|അഡ്മിറ്റ്|പ്രവേശനം/, "admit admission"],
  [/പ്രൊഫൈൽ/, "profile"],
  [/അറ്റൻഡൻസ്|ഹാജർ/, "attendance"],
  [/സ്റ്റാഫ്|ജീവനക്കാ/, "staff"],
  [/ശമ്പളം|പേറോൾ/, "salary payroll"],
  [/സെറ്റപ്പ്|സജ്ജീകര/, "setup"],
  [/ക്രമീകരണം|സെറ്റിംഗ്/, "settings"],
  [/കുടിശ്ശിക|ബാക്കി/, "overdue outstanding due"],
  [/റിപ്പോർട്ട്/, "report"],
  [/ബാക്കപ്പ്/, "backup"],
  [/ഉപയോക്ത/, "users"],
  [/ക്ലാസ്/, "class"],
  [/ബ്രാഞ്ച്|ക്യാമ്പസ്/, "branch campus"],
];

/** Append English help keywords for Malayalam questions so guide search can match. */
export function expandHelpQuery(query: string): string {
  const extra: string[] = [];
  for (const [pattern, english] of MALAYALAM_HELP_ALIASES) {
    if (pattern.test(query)) extra.push(english);
  }
  return extra.length ? `${query} ${extra.join(" ")}` : query;
}

const STOP_WORDS = new Set([
  "how",
  "do",
  "does",
  "can",
  "the",
  "to",
  "in",
  "on",
  "of",
  "for",
  "and",
  "or",
  "is",
  "it",
  "my",
  "we",
  "our",
  "an",
  "what",
  "where",
  "when",
  "why",
  "with",
  "please",
  "feezo",
]);

export function tokenizeHelpQuery(query: string): string[] {
  return normalize(expandHelpQuery(query))
    .split(/[^a-z0-9&]+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

/** 0 = no match. Every token must hit somewhere unless `loose` is set. */
export function scoreHelpGuide(guide: HelpGuide, tokens: string[], loose = false): number {
  const title = normalize(guide.title);
  const summary = normalize(guide.summary);
  const keywords = normalize(guide.keywords.join(" "));
  const body = normalize(
    guide.steps.map((s) => `${s.title} ${s.body} ${s.tip ?? ""} ${s.warning ?? ""}`).join(" "),
  );
  const flowchart = normalize(
    guide.flowchart ? `${guide.flowchart.title} ${guide.flowchart.mermaid}` : "",
  );
  const procedure = normalize(guide.procedure ?? "");
  let score = 0;
  let hits = 0;
  for (const token of tokens) {
    let hit = 0;
    if (title.includes(token)) hit += 6;
    if (keywords.includes(token)) hit += 4;
    if (summary.includes(token)) hit += 2;
    if (flowchart.includes(token)) hit += 2;
    if (procedure.includes(token)) hit += 1;
    if (body.includes(token)) hit += 1;
    if (!hit && !loose) return 0;
    if (hit) hits += 1;
    score += hit;
  }
  return loose && hits === 0 ? 0 : score;
}

function matchesAll(text: string, tokens: string[]) {
  const hay = normalize(text);
  return tokens.every((t) => hay.includes(t));
}

export type HelpSearchResult = {
  guides: HelpGuide[];
  terms: GlossaryTerm[];
  faqs: HelpFaq[];
};

export function searchHelp(
  query: string,
  guides: HelpGuide[],
  opts?: { loose?: boolean },
): HelpSearchResult {
  const tokens = tokenizeHelpQuery(query);
  if (!tokens.length) return { guides: [], terms: [], faqs: [] };
  const loose = Boolean(opts?.loose);
  const ranked = guides
    .map((g) => ({ g, s: scoreHelpGuide(g, tokens, loose) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.g);
  const terms = HELP_GLOSSARY.filter((t) => matchesAll(`${t.term} ${t.meaning}`, tokens));
  const faqs = HELP_FAQS.filter((f) => matchesAll(`${f.question} ${f.answer}`, tokens));
  return { guides: ranked, terms, faqs };
}
