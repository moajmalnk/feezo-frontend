import { ApiError, apiRequest, apiRequestOrigin, getApiToken } from "@/lib/api/client";
import type { BlogAiDraftSnapshot } from "@/lib/blog-ai-bridge";

export type BlogAiLocale = "en" | "ml";

export type BlogAiChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type BlogAiPendingAction = {
  id: string;
  type: string;
  summary: string;
  payload: Record<string, unknown>;
  api: string;
  status: string;
};

export type BlogAiNavigation = {
  to: string;
  label?: string;
};

export type BlogAiUiBlock =
  | {
      type: "cards";
      items: Array<{ title: string; value?: string; subtitle?: string }>;
    }
  | {
      type: "table";
      title?: string;
      columns: string[];
      rows: Array<Array<string | number>>;
    }
  | {
      type: "chart";
      chartType: "bar" | "pie";
      title?: string;
      labels: string[];
      values: number[];
    };

export type BlogAiChatResponse = {
  reply: string;
  blocks: BlogAiUiBlock[];
  pendingActions: BlogAiPendingAction[];
  navigations: BlogAiNavigation[];
  model?: string;
};

function normalizeBlogAiChat(data: Partial<BlogAiChatResponse> | null | undefined): BlogAiChatResponse {
  return {
    reply: data?.reply ?? "",
    blocks: Array.isArray(data?.blocks) ? (data.blocks as BlogAiUiBlock[]) : [],
    pendingActions: Array.isArray(data?.pendingActions) ? data.pendingActions : [],
    navigations: Array.isArray(data?.navigations) ? data.navigations : [],
    model: data?.model,
  };
}

async function apiBlogAiChatJson(
  input: {
    messages: BlogAiChatMessage[];
    locale: BlogAiLocale;
    context?: { path?: string; draft?: BlogAiDraftSnapshot | null };
  },
  signal?: AbortSignal,
): Promise<BlogAiChatResponse> {
  const data = await apiRequest<BlogAiChatResponse>("/api/super-admin/blog-ai.php", {
    method: "POST",
    body: { action: "chat", ...input },
    timeoutMs: 45_000,
    signal,
  });
  return normalizeBlogAiChat(data);
}

async function apiBlogAiChatStream(
  input: {
    messages: BlogAiChatMessage[];
    locale: BlogAiLocale;
    context?: { path?: string; draft?: BlogAiDraftSnapshot | null };
  },
  signal: AbortSignal | undefined,
  onDelta: (text: string) => void,
): Promise<BlogAiChatResponse> {
  const token = getApiToken();
  if (!token) throw new ApiError("Unauthorized: Missing token", 401);
  const res = await fetch(`${apiRequestOrigin()}/api/super-admin/blog-ai.php`, {
    method: "POST",
    headers: {
      Accept: "text/event-stream",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action: "chat", stream: true, ...input }),
    signal,
  });
  const contentType = res.headers.get("content-type") || "";
  if (!res.ok || !contentType.includes("text/event-stream") || !res.body) {
    throw new ApiError(`Request failed (${res.status})`, res.status);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let reply = "";
  let done: BlogAiChatResponse | null = null;

  const consume = (block: string) => {
    const lines = block.split("\n");
    let event = "message";
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) return;
    const payload = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
    if (event === "delta" && typeof payload.text === "string" && payload.text) {
      reply += payload.text;
      onDelta(reply);
      return;
    }
    if (event === "error") {
      throw new ApiError(typeof payload.error === "string" ? payload.error : "Blog AI failed", Number(payload.status) || 502);
    }
    if (event === "done") {
      done = normalizeBlogAiChat(payload as Partial<BlogAiChatResponse>);
    }
  };

  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) consume(part);
  }
  if (buffer.trim()) consume(buffer);
  const finished = done as BlogAiChatResponse | null;
  if (!finished) {
    if (!reply) throw new ApiError("Blog AI stream ended without a reply", 502);
    return normalizeBlogAiChat({ reply });
  }
  return finished.reply ? finished : normalizeBlogAiChat({ ...finished, reply });
}

export async function apiBlogAiChat(
  input: {
    messages: BlogAiChatMessage[];
    locale: BlogAiLocale;
    context?: { path?: string; draft?: BlogAiDraftSnapshot | null };
  },
  signal?: AbortSignal,
  onDelta?: (text: string) => void,
): Promise<BlogAiChatResponse> {
  if (onDelta) {
    let received = false;
    try {
      return await apiBlogAiChatStream(input, signal, (text) => {
        received = true;
        onDelta(text);
      });
    } catch (err) {
      if (signal?.aborted || received) throw err;
      return apiBlogAiChatJson(input, signal);
    }
  }
  return apiBlogAiChatJson(input, signal);
}

export async function apiBlogAiTranscribe(input: {
  audioBase64: string;
  mimeType: string;
  locale: BlogAiLocale;
}): Promise<{ text: string; model?: string }> {
  return apiRequest("/api/super-admin/blog-ai.php", {
    method: "POST",
    timeoutMs: 50_000,
    body: {
      action: "transcribe",
      audioBase64: input.audioBase64,
      mimeType: input.mimeType,
      locale: input.locale,
    },
  });
}

export async function apiBlogAiFeedback(input: {
  messageId: string;
  rating: "up" | "down" | null;
  content?: string;
  locale?: BlogAiLocale;
  model?: string;
}): Promise<{ id?: string; rating?: string; messageId: string; cleared?: boolean }> {
  return apiRequest("/api/super-admin/blog-ai.php", {
    method: "POST",
    body: {
      action: "feedback",
      messageId: input.messageId,
      rating: input.rating,
      content: input.content,
      locale: input.locale ?? "en",
      model: input.model,
    },
  });
}
