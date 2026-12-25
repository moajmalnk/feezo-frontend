/** Local Feezo device agent (feezo_device_agent.py) — browser cannot reach it from the API. */
export const LAN_AGENT_HEALTH_URL = "http://127.0.0.1:8787/health";
export const LAN_AGENT_SYNC_BASE = "http://127.0.0.1:8787";

const SESSION_KEY = "feezo/lan-agent-available/v1";

export type LanAgentProbe = {
  running: boolean;
  deviceReachable: boolean | null;
  lastError: string | null;
};

/** Skip localhost health checks until we've seen the agent in this tab session (avoids failed /health on every Devices open). */
export function shouldProbeLanAgent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function markLanAgentAvailable(): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function clearLanAgentAvailable(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export async function probeLanAgent(opts?: {
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<LanAgentProbe> {
  const timeoutMs = opts?.timeoutMs ?? 900;
  try {
    const ctrl = new AbortController();
    const outer = opts?.signal;
    if (outer) {
      if (outer.aborted) {
        ctrl.abort();
      } else {
        outer.addEventListener("abort", () => ctrl.abort(), { once: true });
      }
    }
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(LAN_AGENT_HEALTH_URL, {
      signal: ctrl.signal,
      cache: "no-store",
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { running: false, deviceReachable: null, lastError: null };
    }
    const body = (await res.json()) as {
      deviceReachable?: boolean;
      lastError?: string | null;
    };
    markLanAgentAvailable();
    return {
      running: true,
      deviceReachable:
        typeof body.deviceReachable === "boolean" ? body.deviceReachable : null,
      lastError: body.lastError ?? null,
    };
  } catch {
    return { running: false, deviceReachable: null, lastError: null };
  }
}