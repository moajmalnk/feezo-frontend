import { useMemo, useState } from "react";
import { Copy, CornerDownLeft, ExternalLink, Globe } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { insertLinkIntoActiveEditor } from "./focusedEditor";

interface ExternalLinkSuggestion {
  title: string;
  anchor: string;
  url: string;
  category: string;
  keywords: string[];
}

/**
 * Curated list of authoritative, non-social https:// sources relevant to Indian schools,
 * fee collection, digital payments, compliance, transport, and education management.
 */
const AUTHORITATIVE_SOURCES: ExternalLinkSuggestion[] = [
  {
    title: "NPCI — Unified Payments Interface (UPI)",
    anchor: "NPCI UPI payment guidelines",
    url: "https://www.npci.org.in/what-we-do/upi/product-overview",
    category: "Payments",
    keywords: [
      "upi",
      "online",
      "payment",
      "fee",
      "receipt",
      "digital",
      "collection",
      "cashless",
      "transfer",
      "gateway",
      "bank",
      "reconciliation",
    ],
  },
  {
    title: "RBI — Digital Payments & Banking Guidelines",
    anchor: "Reserve Bank of India (RBI)",
    url: "https://www.rbi.org.in/",
    category: "Finance",
    keywords: [
      "payment",
      "receipt",
      "audit",
      "reconciliation",
      "bank",
      "finance",
      "accounting",
      "cash",
      "ledger",
      "fee",
      "online",
      "digital",
    ],
  },
  {
    title: "CBSE — Central Board of Secondary Education",
    anchor: "CBSE official portal",
    url: "https://www.cbse.gov.in/",
    category: "Education Board",
    keywords: [
      "cbse",
      "school",
      "board",
      "affiliation",
      "fee",
      "transport",
      "bus",
      "safety",
      "exam",
      "admission",
      "policy",
      "compliance",
    ],
  },
  {
    title: "UDISE+ — Unified District Information System for Education",
    anchor: "UDISE+ school data portal",
    url: "https://udiseplus.gov.in/",
    category: "Education Data",
    keywords: [
      "school",
      "data",
      "enrollment",
      "student",
      "record",
      "attendance",
      "report",
      "india",
      "erp",
      "management",
      "compliance",
    ],
  },
  {
    title: "Ministry of Education — Government of India",
    anchor: "Ministry of Education, India",
    url: "https://www.education.gov.in/",
    category: "Government",
    keywords: [
      "education",
      "school",
      "nep",
      "policy",
      "digital",
      "india",
      "student",
      "institution",
      "administration",
    ],
  },
  {
    title: "National Education Policy (NEP) 2020",
    anchor: "National Education Policy 2020",
    url: "https://www.education.gov.in/nep/about-nep",
    category: "Policy",
    keywords: [
      "nep",
      "policy",
      "curriculum",
      "school",
      "digital",
      "erp",
      "modern",
      "reform",
      "assessment",
    ],
  },
  {
    title: "Kerala General Education Department",
    anchor: "Kerala General Education Department",
    url: "https://education.kerala.gov.in/",
    category: "Kerala",
    keywords: [
      "kerala",
      "state",
      "school",
      "malayalam",
      "ernakulam",
      "kochi",
      "kozhikode",
      "trivandrum",
      "board",
    ],
  },
  {
    title: "MoRTH — Road Transport & School Bus Safety",
    anchor: "Ministry of Road Transport and Highways",
    url: "https://morth.nic.in/",
    category: "Transport",
    keywords: [
      "transport",
      "bus",
      "route",
      "stop",
      "safety",
      "vehicle",
      "driver",
      "gps",
      "commute",
      "fleet",
    ],
  },
  {
    title: "CERT-In — Indian Computer Emergency Response Team",
    anchor: "CERT-In data security guidelines",
    url: "https://www.cert-in.org.in/",
    category: "Security",
    keywords: [
      "security",
      "privacy",
      "data",
      "backup",
      "cloud",
      "erp",
      "software",
      "online",
      "digital",
      "password",
    ],
  },
  {
    title: "MeitY — Digital India & DPDP Data Protection",
    anchor: "Ministry of Electronics and IT (MeitY)",
    url: "https://www.meity.gov.in/",
    category: "Digital India",
    keywords: [
      "digital",
      "privacy",
      "data",
      "software",
      "cloud",
      "automation",
      "paperless",
      "online",
      "whatsapp",
    ],
  },
  {
    title: "ICAI — Accounting & Audit Standards (India)",
    anchor: "Institute of Chartered Accountants of India (ICAI)",
    url: "https://www.icai.org/",
    category: "Accounting",
    keywords: [
      "audit",
      "accounting",
      "receipt",
      "ledger",
      "expense",
      "cash",
      "reconciliation",
      "bookkeeping",
      "tax",
      "finance",
      "gst",
    ],
  },
  {
    title: "CBIC GST Portal — Tax & Invoicing Rules",
    anchor: "CBIC GST guidelines",
    url: "https://www.cbic.gov.in/",
    category: "Tax & Compliance",
    keywords: [
      "gst",
      "tax",
      "invoice",
      "receipt",
      "compliance",
      "tuition",
      "coaching",
      "institute",
      "billing",
    ],
  },
  {
    title: "NCERT — National Council of Educational Research",
    anchor: "NCERT official portal",
    url: "https://ncert.nic.in/",
    category: "Education",
    keywords: [
      "ncert",
      "school",
      "student",
      "teacher",
      "parent",
      "learning",
      "curriculum",
      "attendance",
      "academic",
    ],
  },
  {
    title: "CISCE — ICSE & ISC Council",
    anchor: "CISCE official website",
    url: "https://cisce.org/",
    category: "Education Board",
    keywords: [
      "icse",
      "isc",
      "cisce",
      "school",
      "board",
      "exam",
      "admission",
      "fee",
    ],
  },
];

function scoreSource(source: ExternalLinkSuggestion, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const hay = `${source.title} ${source.category} ${source.keywords.join(" ")}`.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (source.keywords.includes(tok)) {
      score += 4;
    } else if (hay.includes(tok)) {
      score += 2;
    }
  }
  return score;
}

/**
 * Curated authoritative external link suggestions ranked against the post title / focus keyword.
 * Insert links directly at the cursor of the last-focused section editor.
 */
export function BlogExternalLinkSuggestions({
  seedQuery,
  className,
}: {
  seedQuery: string;
  className?: string;
}) {
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const raw = (query.trim() || seedQuery.trim()).toLowerCase();
    const tokens = raw
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);

    const ranked = AUTHORITATIVE_SOURCES.map((src) => ({
      src,
      score: scoreSource(src, tokens),
    })).sort((a, b) => b.score - a.score);

    // If user typed an explicit search query, filter to matches (or show top 5 if none).
    if (query.trim()) {
      const matched = ranked.filter((r) => r.score > 0).map((r) => r.src);
      return matched.slice(0, 6);
    }

    return ranked.slice(0, 6).map((r) => r.src);
  }, [query, seedQuery]);

  const copy = async (item: ExternalLinkSuggestion) => {
    try {
      await navigator.clipboard.writeText(item.url);
      toast.success(`Copied ${item.url}`);
    } catch {
      window.prompt("Copy this link:", item.url);
    }
  };

  const insert = (item: ExternalLinkSuggestion) => {
    if (insertLinkIntoActiveEditor(item.url, item.anchor)) {
      toast.success("External link inserted");
    } else {
      toast.message("Click inside a section's text first, then insert.");
    }
  };

  return (
    <section
      className={cn("rounded-2xl border bg-card p-4 shadow-sm", className)}
      aria-label="External link suggestions"
    >
      <div className="flex items-center gap-2">
        <Globe className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">External link suggestions</h3>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Trusted non-social sources matched to your topic. Click inside a Content Block, then click Insert.
      </p>
      <Input
        className="mt-2.5 h-8 text-xs"
        placeholder={
          seedQuery ? `Matched to “${seedQuery.slice(0, 36)}”` : "Search (e.g. UPI, CBSE, transport, GST)…"
        }
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          No matches for “{query}” — try UPI, RBI, CBSE, transport, Kerala, GST, or clear search.
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {items.map((item) => (
            <li key={item.url} className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{item.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.category} · {item.url.replace(/^https?:\/\//, "")}
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                aria-label={`Open ${item.title}`}
                onClick={() => window.open(item.url, "_blank", "noopener,noreferrer")}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                aria-label={`Copy ${item.url}`}
                onClick={() => void copy(item)}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                aria-label={`Insert link to ${item.title}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(item)}
              >
                <CornerDownLeft className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
