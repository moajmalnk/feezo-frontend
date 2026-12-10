import type { Editor } from "@tiptap/react";

/** Last-focused section editor, so sidebar tools (link suggestions) can insert at the cursor. */
let lastFocusedEditor: Editor | null = null;

export function setFocusedEditor(editor: Editor): void {
  lastFocusedEditor = editor;
}

export function clearFocusedEditor(): void {
  if (lastFocusedEditor?.isDestroyed) lastFocusedEditor = null;
}

/** Links the current selection, or inserts `text` as a link at the cursor. False when no editor was focused. */
export function insertLinkIntoActiveEditor(href: string, text: string): boolean {
  const ed = lastFocusedEditor;
  if (!ed || ed.isDestroyed) return false;
  const chain = ed.chain().focus();
  if (!ed.state.selection.empty) {
    chain.extendMarkRange("link").setLink({ href }).run();
  } else {
    chain
      .insertContent([
        { type: "text", text, marks: [{ type: "link", attrs: { href } }] },
        { type: "text", text: " " },
      ])
      .run();
  }
  return true;
}
