import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Loader2, Pencil, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";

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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteBlogAuthor,
  fetchBlogAuthors,
  saveBlogAuthor,
  type BlogAuthorInput,
  type BlogAuthorProfile,
} from "@/lib/api/blogs";
import { ApiError } from "@/lib/api/client";

const EMPTY: BlogAuthorInput = {
  name: "",
  slug: "",
  role: "",
  credentials: "",
  bio: "",
  avatarUrl: "",
  linkedinUrl: "",
};

function toInput(author: BlogAuthorProfile): BlogAuthorInput {
  return {
    id: author.id,
    name: author.name,
    slug: author.slug,
    role: author.role ?? "",
    credentials: author.credentials ?? "",
    bio: author.bio ?? "",
    avatarUrl: author.avatarUrl ?? "",
    linkedinUrl: author.linkedinUrl ?? "",
  };
}

/** E-E-A-T author entities: public profile at /author/{slug}, selectable in the editor. */
export function BlogAuthorsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [authors, setAuthors] = useState<BlogAuthorProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<BlogAuthorInput | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<BlogAuthorProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAuthors(await fetchBlogAuthors());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load authors");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setForm(null);
      void load();
    }
  }, [open, load]);

  const set = (key: keyof BlogAuthorInput) => (value: string) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const save = async () => {
    if (!form?.name.trim()) {
      toast.error("Name is required");
      return;
    }
    setBusy(true);
    try {
      await saveBlogAuthor({ ...form, name: form.name.trim() });
      toast.success(form.id ? "Author updated" : "Author added");
      setForm(null);
      await load();
    } catch (err) {
      toast.error(
        err instanceof ApiError || err instanceof Error ? err.message : "Could not save author",
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteBlogAuthor(pendingDelete.id);
      toast.success("Author deleted");
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete author");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Blog authors</DialogTitle>
            <DialogDescription>
              Named authors and reviewers with a public profile page. Real names, roles and
              credentials strengthen E-E-A-T signals for every post they write or review.
            </DialogDescription>
          </DialogHeader>

          {form ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="author-name">Name *</Label>
                <Input
                  id="author-name"
                  value={form.name}
                  onChange={(e) => set("name")(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="author-slug">Profile slug</Label>
                <Input
                  id="author-slug"
                  placeholder="auto from name"
                  value={form.slug ?? ""}
                  onChange={(e) => set("slug")(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="author-role">Role</Label>
                <Input
                  id="author-role"
                  placeholder="e.g. School accounts specialist"
                  value={form.role ?? ""}
                  onChange={(e) => set("role")(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="author-credentials">Credentials</Label>
                <Input
                  id="author-credentials"
                  placeholder="e.g. CA, 10+ years school finance"
                  value={form.credentials ?? ""}
                  onChange={(e) => set("credentials")(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="author-avatar">Photo URL</Label>
                <Input
                  id="author-avatar"
                  placeholder="https://…"
                  value={form.avatarUrl ?? ""}
                  onChange={(e) => set("avatarUrl")(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="author-linkedin">LinkedIn URL</Label>
                <Input
                  id="author-linkedin"
                  placeholder="https://www.linkedin.com/in/…"
                  value={form.linkedinUrl ?? ""}
                  onChange={(e) => set("linkedinUrl")(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="author-bio">Bio</Label>
                <Textarea
                  id="author-bio"
                  rows={4}
                  placeholder="First-hand experience with school fees, accounts or payments."
                  value={form.bio ?? ""}
                  onChange={(e) => set("bio")(e.target.value)}
                />
              </div>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading authors…
            </div>
          ) : authors.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No authors yet. Posts use the default byline until you add one.
            </p>
          ) : (
            <ul className="min-w-0 divide-y overflow-hidden rounded-xl border">
              {authors.map((author) => (
                <li key={author.id} className="flex min-w-0 items-center gap-3 px-3 py-3 sm:px-4">
                  {author.avatarUrl ? (
                    <img
                      src={author.avatarUrl}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                      <UserRound className="h-4 w-4 text-muted-foreground" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{author.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[author.role, author.credentials].filter(Boolean).join(" · ") ||
                        `/author/${author.slug}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button asChild size="icon" variant="ghost" aria-label="View profile">
                      <a href={`/author/${author.slug}`} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit author"
                      onClick={() => setForm(toInput(author))}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete author"
                      onClick={() => setPendingDelete(author)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <DialogFooter className="gap-2">
            {form ? (
              <>
                <Button variant="outline" onClick={() => setForm(null)} disabled={busy}>
                  Cancel
                </Button>
                <Button onClick={() => void save()} disabled={busy}>
                  {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                  {form.id ? "Save author" : "Add author"}
                </Button>
              </>
            ) : (
              <Button onClick={() => setForm({ ...EMPTY })}>Add author</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(next) => {
          if (!next && !deleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {pendingDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Posts keep their content, but they will lose this author byline and profile link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Delete author
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
