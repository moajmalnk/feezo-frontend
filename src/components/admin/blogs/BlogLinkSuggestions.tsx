import { useEffect, useState } from "react";
import { Copy, CornerDownLeft, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchBlogLinkSuggestions, type BlogLinkSuggestion } from "@/lib/api/blogs";
import { cn } from "@/lib/utils";

import { insertLinkIntoActiveEditor } from "./focusedEditor";

/**
 * Internal link ideas from published posts + key site pages, ranked against the title /
 * focus keyword. Insert links at the cursor of the last-focused section editor.
 */
export function BlogLinkSuggestions({
  seedQuery,
  excludeId,
  className,
}: {
  seedQuery: string;
  excludeId?: number | null;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<BlogLinkSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const effective = (query.trim() || seedQuery.trim()).slice(0, 120);

  useEffect(() => {
    if (effective.length < 3) {
      setItems([]);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      setLoading(true);
      fetchBlogLinkSuggestions(effective, excludeId)
        .then((rows) => {
          if (!cancelled) setItems(rows);
        })
        .catch(() => {
          if (!cancelled) setItems([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [effective, excludeId]);

  const copy = async (item: BlogLinkSuggestion) => {
    try {
      await navigator.clipboard.writeText(item.path);
      toast.success(`Copied ${item.path}`);
    } catch {
      window.prompt("Copy this link:", item.path);
    }
  };

  const insert = (item: BlogLinkSuggestion) => {
    if (insertLinkIntoActiveEditor(item.path, item.title)) {
      toast.success("Link inserted");
    } else {
      toast.message("Click inside a section's text first, then insert.");
    }
  };

  return (
    <section
      className={cn("rounded-2xl border bg-card p-4 shadow-sm", className)}
      aria-label="Internal link suggestions"
    >
      <div className="flex items-center gap-2">
        <Link2 className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Internal link suggestions</h3>
        {loading ? <Loader2 className="ml-auto h-3.5 w-3.5 animate-spin text-muted-foreground" /> : null}
      </div>
      <Input
        className="mt-3 h-8 text-xs"
        placeholder={seedQuery ? `Using “${seedQuery.slice(0, 40)}”` : "Search posts & pages…"}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {effective.length < 3
            ? "Add a title or focus keyword to see related posts and pages."
            : loading
              ? "Finding related content…"
              : "No matches yet — try a broader term."}
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {items.map((item) => (
            <li key={item.path} className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{item.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.type === "page" ? "Page · " : ""}
                  {item.path}
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                aria-label={`Copy ${item.path}`}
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
