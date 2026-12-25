import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cloud,
  CreditCard,
  Download,
  Fingerprint,
  HelpCircle,
  Loader2,
  Plus,
  RefreshCw,
  ScanFace,
  Search,
  Server,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiBiometricCommand,
  apiBiometricDevices,
  apiBiometricDeviceUsers,
  apiBiometricEnrollments,
  apiBiometricPunches,
  apiBiometricRealtime,
  apiBiometricRegisterDevice,
  apiBiometricUserMapBind,
  apiBiometricUserMapDelete,
  apiBiometricUserMapList,
  type BiometricDevice,
  type BiometricDeviceUser,
  type BiometricEnrollment,
  type BiometricPunch,
  type BiometricServerInfo,
  type BiometricUserMap,
} from "@/lib/api/biometric";
import {
  LAN_AGENT_SYNC_BASE,
  probeLanAgent,
  shouldProbeLanAgent,
  clearLanAgentAvailable,
  markLanAgentAvailable,
} from "@/lib/biometric-lan-agent";
import { todayYmd } from "@/lib/student-attendance";
import { useTenantStore } from "@/lib/tenant-store";
import { cn, glassCardClass } from "@/lib/utils";

/** Map PIN label: "2 (Jidhin)" when device roster has a name. */
function pinWithDeviceName(pin: string, nameByPin: Map<string, string>): string {
  const name = (nameByPin.get(pin) || "").trim();
  return name ? `${pin} (${name})` : pin;
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso.replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function VerifyBadge({ label }: { label: string }) {
  const lower = label.toLowerCase();
  const isFace = lower.includes("face");
  const isCard = lower.includes("card") && !isFace;
  const isFinger = lower.includes("finger");
  const Icon = isFace ? ScanFace : isCard ? CreditCard : Fingerprint;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        isFace
          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
          : isCard
            ? "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200"
            : isFinger
              ? "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200"
              : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-zinc-300",
      )}
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

const SETUP_STEPS = [
  {
    title: "Register in Feezo",
    body: "Attendance → Devices → Register device. Enter the Serial Number (SN) from the machine menu (e.g. NFZ…).",
  },
  {
    title: "Connect Ethernet",
    body: "Plug the machine into your router. Set DHCP ON. Confirm the device has internet.",
  },
  {
    title: "Cloud Server (on machine)",
    body: "Mode ADMS · Domain ON · Address api.feezo.app · Port 80 · Proxy OFF. Skip HTTPS if the menu has no SSL option.",
  },
  {
    title: "Enroll Face / Finger / Card",
    body: "On the machine: User Management → enroll Face (and/or Fingerprint, Card) for each User ID. Feezo collects face templates when the device uploads FACE/fdata.",
  },
  {
    title: "Keep LAN agent running",
    body: "On a Mac/PC on the same network: run feezo_device_agent.py and leave it open. Feezo Sync uses it to pull punches — Cloud ADMS alone often stays Idle.",
  },
  {
    title: "Sync punches + Map PINs",
    body: "Punch with face/finger/card → Sync in Feezo → Map each PIN to student/staff so names appear (device name shows in brackets).",
  },
] as const;

function DeviceBone({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn(
        "skeleton-shimmer relative animate-none overflow-hidden rounded-xl bg-black/[0.07] dark:bg-white/[0.08]",
        className,
      )}
    />
  );
}

function BiometricDevicesPanelSkeleton() {
  return (
    <div
      className="space-y-4"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading biometric devices"
    >
      <p className="sr-only">Loading devices, punch feed, and mappings…</p>
      <div className={cn(glassCardClass, "space-y-3 p-4")}>
        <div className="flex flex-wrap items-center gap-3">
          <DeviceBone className="h-6 w-14 rounded-full" />
          <DeviceBone className="h-4 min-w-[12rem] flex-1 max-w-lg" />
          <div className="flex flex-wrap gap-2">
            <DeviceBone className="h-8 w-14 rounded-full" />
            <DeviceBone className="h-8 w-14 rounded-full" />
            <DeviceBone className="h-8 w-24 rounded-full" />
            <DeviceBone className="h-8 w-24 rounded-full" />
            <DeviceBone className="h-8 w-28 rounded-full" />
          </div>
        </div>
        <DeviceBone className="h-14 w-full" />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className={cn(glassCardClass, "space-y-3 p-4 lg:col-span-2")}>
          <DeviceBone className="h-4 w-32" />
          {Array.from({ length: 5 }).map((_, i) => (
            <DeviceBone key={i} className="h-14 w-full" />
          ))}
        </div>
        <div className={cn(glassCardClass, "space-y-3 p-4 lg:col-span-3")}>
          <div className="flex items-center justify-between gap-2">
            <DeviceBone className="h-4 w-36" />
            <DeviceBone className="h-8 w-20 rounded-full" />
          </div>
          <DeviceBone className="h-16 w-full" />
          <DeviceBone className="h-16 w-full" />
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-white/10">
            <DeviceBone className="h-4 w-44" />
            <DeviceBone className="h-10 w-full" />
            <DeviceBone className="h-10 w-full" />
          </div>
        </div>
      </div>

      <div className={cn(glassCardClass, "space-y-3 p-4")}>
        <div className="flex flex-wrap items-end gap-2">
          <DeviceBone className="h-9 w-[7.5rem]" />
          <DeviceBone className="h-9 w-[7.5rem]" />
          <DeviceBone className="h-9 min-w-[10rem] flex-1" />
          <DeviceBone className="h-9 w-36 rounded-xl" />
          <DeviceBone className="h-9 w-28 rounded-full" />
        </div>
        {Array.from({ length: 6 }).map((_, i) => (
          <DeviceBone key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function BiometricDevicesPanel() {
  const { activeStudents, activeStaff } = useTenantStore();
  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState<BiometricDevice[]>([]);
  const [server, setServer] = useState<BiometricServerInfo | null>(null);
  const [liveFeed, setLiveFeed] = useState<BiometricPunch[]>([]);
  const [sinceId, setSinceId] = useState(0);
  const [maps, setMaps] = useState<BiometricUserMap[]>([]);
  const [deviceUsers, setDeviceUsers] = useState<BiometricDeviceUser[]>([]);
  const [enrollments, setEnrollments] = useState<BiometricEnrollment[]>([]);
  const [enrollSummary, setEnrollSummary] = useState({
    face: 0,
    fingerprint: 0,
    photo: 0,
    total: 0,
  });

  const [from, setFrom] = useState(todayYmd());
  const [to, setTo] = useState(todayYmd());
  const [search, setSearch] = useState("");
  const [punchState, setPunchState] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<BiometricPunch[]>([]);
  const [total, setTotal] = useState(0);
  const [logsBusy, setLogsBusy] = useState(false);
  const [refreshBusy, setRefreshBusy] = useState(false);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [regSn, setRegSn] = useState("");
  const [regName, setRegName] = useState("");
  const [regBusy, setRegBusy] = useState(false);

  const [mapOpen, setMapOpen] = useState(false);
  const [mapPin, setMapPin] = useState("");
  const [mapType, setMapType] = useState<"student" | "staff">("student");
  const [mapEntityId, setMapEntityId] = useState("");
  const [mapBusy, setMapBusy] = useState(false);
  const [syncBusySn, setSyncBusySn] = useState<string | null>(null);
  const [syncPhase, setSyncPhase] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  /** Local LAN bridge status (no spam — light poll + Sync probe). */
  const [agentStatus, setAgentStatus] = useState<{
    running: boolean;
    deviceReachable: boolean | null;
    lastError: string | null;
    checkedAt: number;
  }>({ running: false, deviceReachable: null, lastError: null, checkedAt: 0 });

  const pageSize = 25;

  const loadDevices = useCallback(async () => {
    const data = await apiBiometricDevices();
    setDevices(data.devices);
    setServer(data.server);
  }, []);

  const loadMaps = useCallback(async () => {
    const data = await apiBiometricUserMapList();
    setMaps(data.items);
    if (Array.isArray(data.deviceUsers) && data.deviceUsers.length > 0) {
      setDeviceUsers(data.deviceUsers);
    }
  }, []);

  const loadDeviceUsers = useCallback(async () => {
    try {
      const data = await apiBiometricDeviceUsers();
      setDeviceUsers(data.items);
    } catch {
      // Older backends: names may still arrive via user-map.php deviceUsers
    }
  }, []);

  const loadEnrollments = useCallback(async () => {
    try {
      const data = await apiBiometricEnrollments(40);
      setEnrollments(data.items);
      setEnrollSummary(data.summary);
    } catch {
      // Older backends may not have enrollments.php yet
      setEnrollments([]);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsBusy(true);
    try {
      const data = await apiBiometricPunches({
        from,
        to,
        q: search.trim() || undefined,
        punchState: punchState === "all" ? "" : Number(punchState),
        page,
        pageSize,
      });
      setLogs(data.items);
      setTotal(data.total);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load punch logs");
    } finally {
      setLogsBusy(false);
    }
  }, [from, to, search, punchState, page]);

  const handleRefresh = useCallback(async () => {
    setRefreshBusy(true);
    try {
      await Promise.all([loadDevices(), loadLogs()]);
      const rt = await apiBiometricRealtime(0);
      setLiveFeed(rt.items.slice().reverse());
      setSinceId(rt.latestId);
      if (rt.devices.length) setDevices(rt.devices);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to refresh");
    } finally {
      setRefreshBusy(false);
    }
  }, [loadDevices, loadLogs]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await Promise.all([loadDevices(), loadMaps(), loadDeviceUsers(), loadEnrollments()]);
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof Error ? e.message : "Failed to load devices");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
      if (cancelled) return;
      try {
        const rt = await apiBiometricRealtime(0);
        if (cancelled) return;
        setLiveFeed(rt.items.slice().reverse());
        setSinceId(rt.latestId);
        if (rt.devices.length) setDevices(rt.devices);
      } catch {
        /* Live feed fills in on the next poll — do not block the panel */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadDevices, loadMaps, loadDeviceUsers, loadEnrollments]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  // Live poll every 4s for punches + device online status
  useEffect(() => {
    const id = window.setInterval(() => {
      void (async () => {
        try {
          const rt = await apiBiometricRealtime(sinceId);
          if (rt.devices.length) setDevices(rt.devices);
          if (rt.items.length) {
            setLiveFeed((prev) => {
              const merged = [...rt.items.slice().reverse(), ...prev];
              const seen = new Set<number>();
              return merged
                .filter((p) => {
                  if (seen.has(p.id)) return false;
                  seen.add(p.id);
                  return true;
                })
                .slice(0, 40);
            });
            setSinceId(rt.latestId);
          }
        } catch {
          /* ignore transient poll errors */
        }
      })();
    }, 4000);
    return () => window.clearInterval(id);
  }, [sinceId]);

  const primaryDevice = devices[0] ?? null;
  const onlineCount = devices.filter((d) => d.online).length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const unmappedPins = useMemo(() => {
    const mapped = new Set(maps.map((m) => m.biometricPin));
    const pins = new Set<string>();
    for (const p of [...liveFeed, ...logs]) {
      if (p.biometricPin && !mapped.has(p.biometricPin)) pins.add(p.biometricPin);
    }
    return Array.from(pins).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  }, [maps, liveFeed, logs]);

  const deviceNameByPin = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of deviceUsers) {
      const name = (u.userName || "").trim();
      if (!u.biometricPin || !name) continue;
      // Prefer non-empty; later rows for same PIN overwrite (newest sync wins)
      m.set(u.biometricPin, name);
    }
    return m;
  }, [deviceUsers]);

  const entityOptions = useMemo(() => {
    if (mapType === "student") {
      return activeStudents.map((s) => ({ id: s.id, label: `${s.name} (${s.cls || s.id})` }));
    }
    return activeStaff.map((s) => ({ id: s.id, label: `${s.name} (${s.role || s.id})` }));
  }, [mapType, activeStudents, activeStaff]);

  async function handleRegister() {
    const sn = regSn.trim().toUpperCase();
    if (!sn) {
      toast.error("Enter the device serial number");
      return;
    }
    setRegBusy(true);
    try {
      const res = await apiBiometricRegisterDevice({
        serialNumber: sn,
        deviceName: regName.trim() || undefined,
      });
      setDevices((prev) => {
        const rest = prev.filter((d) => d.serialNumber !== res.device.serialNumber);
        return [res.device, ...rest];
      });
      toast.success("Device registered");
      setRegisterOpen(false);
      setRegSn("");
      setRegName("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Registration failed");
    } finally {
      setRegBusy(false);
    }
  }

  async function handleMapBind() {
    if (!mapPin.trim() || !mapEntityId) {
      toast.error("PIN and person are required");
      return;
    }
    setMapBusy(true);
    try {
      await apiBiometricUserMapBind({
        biometricPin: mapPin.trim(),
        entityType: mapType,
        entityId: mapEntityId,
      });
      toast.success("PIN mapped");
      setMapOpen(false);
      setMapPin("");
      setMapEntityId("");
      await loadMaps();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Mapping failed");
    } finally {
      setMapBusy(false);
    }
  }

  async function handleDeleteMap(pin: string) {
    try {
      await apiBiometricUserMapDelete(pin);
      toast.success("Mapping removed");
      await loadMaps();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  }

  const probeAgent = useCallback(
    async (opts?: { force?: boolean }): Promise<{
      running: boolean;
      deviceReachable: boolean | null;
      lastError: string | null;
    }> => {
      if (!opts?.force && !shouldProbeLanAgent()) {
        const idle = {
          running: false,
          deviceReachable: null as boolean | null,
          lastError: null,
        };
        setAgentStatus({ ...idle, checkedAt: Date.now() });
        return idle;
      }
      const next = await probeLanAgent();
      if (!next.running) {
        clearLanAgentAvailable();
      }
      setAgentStatus({ ...next, checkedAt: Date.now() });
      return next;
    },
    [],
  );

  // Only poll localhost after we've seen the LAN agent this session — opening Devices must not fire /health when the agent is off.
  useEffect(() => {
    if (!shouldProbeLanAgent()) return;
    void probeAgent({ force: true });
    const id = window.setInterval(() => {
      void probeAgent({ force: true });
    }, 20000);
    return () => window.clearInterval(id);
  }, [probeAgent]);

  async function refreshAfterSync() {
    // Cap Feezo refresh so Sync spinner never hangs on slow API
    await Promise.race([
      (async () => {
        await Promise.all([loadDevices(), loadLogs(), loadDeviceUsers()]);
        const rt = await apiBiometricRealtime(0);
        setLiveFeed(rt.items.slice().reverse());
        setSinceId(rt.latestId);
        if (rt.devices.length) setDevices(rt.devices);
      })(),
      new Promise<void>((resolve) => window.setTimeout(resolve, 8000)),
    ]);
  }

  async function handleSyncPunches(sn: string) {
    setSyncBusySn(sn);
    setSyncPhase("Checking link…");
    try {
      // Respect session gate (same as Devices tab) — do not hit 127.0.0.1:8787 when the agent
      // was never seen; browsers log ERR_CONNECTION_REFUSED even for caught fetch failures.
      const health = await probeAgent();

      if (health.running && health.deviceReachable === false) {
        setSyncPhase(null);
        toast.error("Machine not reachable", {
          description:
            "Ethernet / Internet Sharing is down, or the device is off. Reconnect the cable, then Sync again. Punches stay on the machine until then.",
          duration: 9000,
        });
        return;
      }

      if (health.running) {
        setSyncPhase("Pulling from device…");
        const syncCtrl = new AbortController();
        const st = window.setTimeout(() => syncCtrl.abort(), 12000);
        try {
          const syncRes = await fetch(
            `${LAN_AGENT_SYNC_BASE}/sync?sn=${encodeURIComponent(sn)}`,
            { method: "POST", signal: syncCtrl.signal, cache: "no-store" },
          );
          window.clearTimeout(st);
          const body = (await syncRes.json()) as {
            ok?: boolean;
            postedToday?: number;
            usersUpserted?: number;
            error?: string;
            code?: string;
          };
          if (body.ok) {
            markLanAgentAvailable();
            toast.success("Synced from device", {
              description: `${body.postedToday ?? 0} punch(es) · ${
                body.usersUpserted ?? 0
              } user(s) uploaded to Feezo`,
              duration: 6000,
            });
            setSyncPhase("Updating Feezo…");
            await refreshAfterSync();
            void probeAgent();
            return;
          }
          const unreachable =
            body.code === "DEVICE_UNREACHABLE" ||
            /unreachable|connection failed|timed out/i.test(body.error || "");
          if (unreachable) {
            toast.error("Machine not reachable", {
              description:
                body.error ||
                "Reconnect Ethernet / Internet Sharing, then try Sync again.",
              duration: 9000,
            });
            void probeAgent();
            return;
          }
          toast.error("LAN sync failed", {
            description: body.error || "Agent could not complete the pull.",
            duration: 8000,
          });
          return;
        } catch (e) {
          window.clearTimeout(st);
          const aborted = e instanceof DOMException && e.name === "AbortError";
          toast.error(aborted ? "Sync timed out" : "LAN sync failed", {
            description: aborted
              ? "Device did not respond in 12s — check Ethernet and try again."
              : e instanceof Error
                ? e.message
                : "Unknown error",
            duration: 8000,
          });
          void probeAgent();
          return;
        }
      }

      // Agent not running — honest cloud fallback (no long spinner)
      setSyncPhase("Queuing cloud…");
      try {
        await Promise.race([
          apiBiometricCommand({ serialNumber: sn, action: "PULL_LOGS" }),
          new Promise((_, reject) =>
            window.setTimeout(() => reject(new Error("Cloud queue timed out")), 10000),
          ),
        ]);
        toast.message("Cloud sync queued", {
          description:
            "LAN agent is not running on this Mac. Start it for reliable pull — cloud ADMS alone often stays Idle.",
          duration: 9000,
        });
      } catch (e) {
        toast.error("Could not reach Feezo", {
          description: e instanceof Error ? e.message : "Network error",
          duration: 8000,
        });
        return;
      }
      setSyncPhase("Updating Feezo…");
      await refreshAfterSync();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setSyncBusySn(null);
      setSyncPhase(null);
    }
  }

  function exportCsv() {
    const header = [
      "Time",
      "PIN",
      "PIN Label",
      "Device User Name",
      "Feezo Name",
      "Entity Type",
      "Entity ID",
      "Mapped",
      "State",
      "State Code",
      "Verify",
      "Verify Code",
      "Device SN",
      "Received At",
      "Punch ID",
    ];
    const lines = logs.map((p) => {
      const deviceName = (deviceNameByPin.get(p.biometricPin) || "").trim();
      const feezoName = (p.entityName || "").trim();
      return [
        p.punchTime,
        p.biometricPin,
        pinWithDeviceName(p.biometricPin, deviceNameByPin),
        deviceName,
        feezoName,
        p.entityType ?? "",
        p.entityId ?? "",
        feezoName ? "Yes" : "No",
        p.punchStateLabel,
        String(p.punchState),
        p.verifyTypeLabel,
        String(p.verifyType),
        p.deviceSn,
        p.createdAt || "",
        String(p.id),
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(",");
    });
    const blob = new Blob([[header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `biometric-punches-${from}-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return <BiometricDevicesPanelSkeleton />;
  }

  return (
    <div className="space-y-4">
      {/* Status bar */}
      <div className={cn(glassCardClass, "space-y-3 p-4")}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            {onlineCount > 0 ? (
              <Wifi className="h-4 w-4 text-emerald-600" />
            ) : (
              <WifiOff className="h-4 w-4 text-slate-400" />
            )}
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
                onlineCount > 0
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : devices.length > 0
                    ? "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-zinc-300"
                    : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-zinc-400",
              )}
            >
              {onlineCount > 0
                ? "Synced"
                : devices.length > 0
                  ? "Idle"
                  : "No device"}
            </span>
          </div>
          <div className="min-w-0 flex-1 text-[13px] text-slate-600 dark:text-zinc-300">
            {primaryDevice ? (
              <>
                <span className="font-medium text-slate-900 dark:text-zinc-50">
                  {primaryDevice.deviceName || primaryDevice.serialNumber}
                </span>
                {" · "}
                SN {primaryDevice.serialNumber}
                {primaryDevice.lastHeartbeat
                  ? ` · last sync ${formatTime(primaryDevice.lastHeartbeat)}`
                  : ""}
              </>
            ) : (
              <span>No devices registered — start with Setup guide</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500 dark:text-zinc-400">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                agentStatus.running
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-zinc-400",
              )}
              title="Local Feezo device agent on this Mac"
            >
              Agent {agentStatus.running ? "on" : "off"}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                agentStatus.deviceReachable === true
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : agentStatus.deviceReachable === false
                    ? "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200"
                    : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-zinc-400",
              )}
              title="TCP reachability to the biometric machine on LAN"
            >
              Machine{" "}
              {agentStatus.deviceReachable === true
                ? "linked"
                : agentStatus.deviceReachable === false
                  ? "offline"
                  : "—"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Cloud className="h-3.5 w-3.5" />
              {server?.domain ?? "api.feezo.app"}:{server?.port ?? 80}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setGuideOpen(true)}
            >
              <BookOpen className="mr-1 h-3.5 w-3.5" />
              Setup guide
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={refreshBusy}
              onClick={() => void handleRefresh()}
            >
              {refreshBusy ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
              )}
              {refreshBusy ? "Refreshing…" : "Refresh"}
            </Button>
            <Button
              type="button"
              size="sm"
              className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
              onClick={() => setRegisterOpen(true)}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Register device
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50/90 p-3 dark:bg-white/[0.04]">
          {primaryDevice ? (
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-full bg-[#0F766E] text-white hover:bg-[#0d665f]"
              disabled={syncBusySn === primaryDevice.serialNumber}
              onClick={() => void handleSyncPunches(primaryDevice.serialNumber)}
            >
              {syncBusySn === primaryDevice.serialNumber ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              )}
              {syncBusySn === primaryDevice.serialNumber
                ? syncPhase || "Syncing…"
                : "Sync punches"}
            </Button>
          ) : null}
          <p className="text-[12px] leading-snug text-slate-500 dark:text-zinc-400">
            {agentStatus.deviceReachable === false ? (
              <>
                <span className="font-medium text-amber-800 dark:text-amber-200">
                  Machine offline
                </span>{" "}
                — reconnect Ethernet / Internet Sharing. Sync fails fast (no long
                spinner); punches stay on the device until the link is back.
              </>
            ) : agentStatus.running ? (
              <>
                Agent is pulling about every 60s. Live feed updates without
                Refresh once punches reach Feezo.
              </>
            ) : (
              <>
                Start the LAN agent on this Mac for reliable sync. Cloud ADMS
                alone often stays Idle.
              </>
            )}
          </p>
        </div>
      </div>

      {unmappedPins.length > 0 ? (
        <div
          className={cn(
            glassCardClass,
            "flex flex-wrap items-center gap-3 border border-amber-200/70 bg-amber-50/70 p-3 dark:border-amber-500/25 dark:bg-amber-500/10",
          )}
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <p className="min-w-0 flex-1 text-[13px] text-amber-950 dark:text-amber-50">
            Unmapped PIN{unmappedPins.length > 1 ? "s" : ""}{" "}
            <span className="font-mono font-semibold">
              {unmappedPins.map((pin) => pinWithDeviceName(pin, deviceNameByPin)).join(", ")}
            </span>{" "}
            — link each to a student/staff so Feezo names appear.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-full border-amber-300 bg-white/80"
            onClick={() => {
              setMapPin(unmappedPins[0] ?? "");
              setMapOpen(true);
            }}
          >
            Map PIN {pinWithDeviceName(unmappedPins[0] ?? "", deviceNameByPin)}
          </Button>
        </div>
      ) : null}

      {onlineCount === 0 && devices.length > 0 ? (
        <div
          className={cn(
            glassCardClass,
            "flex gap-3 border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]",
          )}
        >
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
          <div className="min-w-0 space-y-1 text-[13px] text-slate-700 dark:text-zinc-200">
            <p className="font-semibold text-slate-900 dark:text-zinc-50">
              {agentStatus.deviceReachable === false
                ? "Machine offline — Ethernet / sharing down"
                : "Idle — waiting for a LAN pull"}
            </p>
            <p className="text-slate-600 dark:text-zinc-400">
              {agentStatus.deviceReachable === false
                ? "The biometric machine is not reachable on the LAN. Plug Ethernet back in (or re-enable Internet Sharing), wait a few seconds, then Sync. Feezo will not hang while the cable is out."
                : "Feezo cloud cannot open your LAN IP. Keep the agent running so punches upload automatically:"}
            </p>
            <pre className="overflow-x-auto rounded-lg bg-slate-900/90 px-3 py-2 text-[11px] leading-relaxed text-emerald-100">
              {`cd feezo-backend
.venv/bin/python tools/feezo_device_agent.py --ip 192.168.2.2 --sn NFZ8263601532`}
            </pre>
            <p className="text-[12px] text-slate-500 dark:text-zinc-400">
              Leave it open — auto-sync every 60s; Feezo live feed updates
              without Refresh. Idle ≠ powered off.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Live feed */}
        <div className={cn(glassCardClass, "space-y-3 p-4 lg:col-span-2")}>
          <div className="flex items-center gap-2">
            <Fingerprint className="h-4 w-4 text-[#0F766E]" />
            <h2 className="text-[14px] font-semibold text-slate-900 dark:text-zinc-50">
              Live punch feed
            </h2>
          </div>
          {liveFeed.length === 0 ? (
            <div className="space-y-3">
              <p className="text-[13px] text-slate-500 dark:text-zinc-400">
                Waiting for punches… Punch on the machine, or sync to pull recent scans.
              </p>
              {primaryDevice ? (
                <Button
                  type="button"
                  size="sm"
                  className="rounded-full bg-[#0F766E] text-white hover:bg-[#0d665f]"
                  disabled={syncBusySn === primaryDevice.serialNumber}
                  onClick={() => void handleSyncPunches(primaryDevice.serialNumber)}
                >
                  {syncBusySn === primaryDevice.serialNumber ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  Sync punches
                </Button>
              ) : null}
            </div>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {liveFeed.map((p) => (
                <li
                  key={p.id}
                  className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-white/5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-slate-900 dark:text-zinc-50">
                        {p.entityName ||
                          `PIN ${pinWithDeviceName(p.biometricPin, deviceNameByPin)}`}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                        <span>{p.punchStateLabel}</span>
                        <VerifyBadge label={p.verifyTypeLabel} />
                      </div>
                    </div>
                    <div className="shrink-0 text-[11px] tabular-nums text-slate-500">
                      {formatTime(p.punchTime)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Devices + PIN map */}
        <div className={cn(glassCardClass, "space-y-3 p-4 lg:col-span-3")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-slate-900 dark:text-zinc-50">
              Devices & PIN maps
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setMapOpen(true)}
            >
              Map PIN
            </Button>
          </div>
          {devices.length === 0 ? (
            <p className="text-[13px] text-slate-500">
              Register your eSSL serial number to claim the device for this school.
            </p>
          ) : (
            <div className="space-y-2">
              {devices.map((d) => (
                <div
                  key={d.serialNumber}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-white/5"
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      d.online ? "bg-emerald-500" : "bg-slate-300",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-slate-900 dark:text-zinc-50">
                      {d.deviceName || d.serialNumber}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {d.serialNumber}
                      {d.lastHeartbeat ? ` · last seen ${formatTime(d.lastHeartbeat)}` : ""}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-full text-[12px]"
                    disabled={syncBusySn === d.serialNumber}
                    onClick={() => void handleSyncPunches(d.serialNumber)}
                  >
                    {syncBusySn === d.serialNumber ? (
                      <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Sync
                  </Button>
                </div>
              ))}
            </div>
          )}

          {maps.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="text-slate-500">
                  <tr>
                    <th className="pb-1 font-medium">PIN</th>
                    <th className="pb-1 font-medium">Person</th>
                    <th className="pb-1 font-medium">Type</th>
                    <th className="pb-1" />
                  </tr>
                </thead>
                <tbody>
                  {maps.map((m) => (
                    <tr key={m.id} className="border-t border-slate-100 dark:border-white/5">
                      <td className="py-1.5 font-mono">
                        {pinWithDeviceName(m.biometricPin, deviceNameByPin)}
                      </td>
                      <td className="py-1.5">{m.entityName}</td>
                      <td className="py-1.5 capitalize">{m.entityType}</td>
                      <td className="py-1.5 text-right">
                        <button
                          type="button"
                          className="text-slate-400 hover:text-red-600"
                          onClick={() => void handleDeleteMap(m.biometricPin)}
                          aria-label="Remove mapping"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-white/10">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900 dark:text-zinc-50">
                <ScanFace className="h-3.5 w-3.5 text-[#0F766E]" />
                Face & bio enrollments
              </h3>
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200">
                  Face {enrollSummary.face}
                </span>
                <span className="rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-800 dark:bg-violet-500/15 dark:text-violet-200">
                  Finger {enrollSummary.fingerprint}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-white/10 dark:text-zinc-300">
                  Photo {enrollSummary.photo}
                </span>
              </div>
            </div>
            {enrollments.length === 0 ? (
              <p className="text-[12px] text-slate-500 dark:text-zinc-400">
                No face/finger uploads yet. On a face device: enroll Face per user, keep Cloud ADMS
                on, then Sync. New FACE/fdata pushes appear here.
              </p>
            ) : (
              <ul className="max-h-36 space-y-1.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {enrollments.slice(0, 12).map((e) => (
                  <li
                    key={e.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[12px] dark:bg-white/5"
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-medium capitalize text-slate-800 dark:text-zinc-100">
                        {e.modality}
                      </span>
                      {" · "}
                      PIN{" "}
                      {e.biometricPin
                        ? pinWithDeviceName(e.biometricPin, deviceNameByPin)
                        : "—"}
                      {e.entityName ? ` · ${e.entityName}` : ""}
                    </span>
                    <span className="shrink-0 tabular-nums text-[11px] text-slate-400">
                      {formatTime(e.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Punch logs table */}
      <div className={cn(glassCardClass, "space-y-3 p-4")}>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">From</Label>
            <DatePicker value={from} onChange={setFrom} valueFormat="iso" className="rounded-xl" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">To</Label>
            <DatePicker value={to} onChange={setTo} valueFormat="iso" className="rounded-xl" />
          </div>
          <div className="min-w-[160px] flex-1 space-y-1">
            <Label className="text-[11px]">Search PIN / name</Label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                className="rounded-xl pl-8"
                placeholder="PIN or name"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Punch</Label>
            <Select
              value={punchState}
              onValueChange={(v) => {
                setPage(1);
                setPunchState(v);
              }}
            >
              <SelectTrigger className="w-[140px] rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All states</SelectItem>
                <SelectItem value="0">Check-In</SelectItem>
                <SelectItem value="1">Check-Out</SelectItem>
                <SelectItem value="2">Break-Out</SelectItem>
                <SelectItem value="3">Break-In</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={logsBusy || logs.length === 0}
            onClick={exportCsv}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>

        {logsBusy ? (
          <div className="flex items-center gap-2 py-8 text-[13px] text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading logs…
          </div>
        ) : logs.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-slate-500">No punches in this range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500 dark:border-white/10">
                  <th className="px-2 py-2 font-semibold">Time</th>
                  <th className="px-2 py-2 font-semibold">PIN</th>
                  <th className="px-2 py-2 font-semibold">Name</th>
                  <th className="px-2 py-2 font-semibold">State</th>
                  <th className="px-2 py-2 font-semibold">Verify</th>
                  <th className="px-2 py-2 font-semibold">Device</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-slate-50 dark:border-white/5"
                  >
                    <td className="px-2 py-2 tabular-nums text-slate-700 dark:text-zinc-200">
                      {formatTime(p.punchTime)}
                    </td>
                    <td className="px-2 py-2 font-mono text-[12px]">
                      {pinWithDeviceName(p.biometricPin, deviceNameByPin)}
                    </td>
                    <td className="px-2 py-2">
                      {p.entityName || (
                        <button
                          type="button"
                          className="text-[12px] font-medium text-[#0F766E] hover:underline"
                          onClick={() => {
                            setMapPin(p.biometricPin);
                            setMapOpen(true);
                          }}
                        >
                          Map{" "}
                          {pinWithDeviceName(p.biometricPin, deviceNameByPin)}
                        </button>
                      )}
                    </td>
                    <td className="px-2 py-2">{p.punchStateLabel}</td>
                    <td className="px-2 py-2">
                      <VerifyBadge label={p.verifyTypeLabel} />
                    </td>
                    <td className="px-2 py-2 text-[12px] text-slate-500">{p.deviceSn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between text-[12px] text-slate-500">
          <span>
            {total} punch{total === 1 ? "" : "es"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </Button>
            <span>
              {page} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Setup guide */}
      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[#0F766E]" />
              Connect attendance device to Feezo
            </DialogTitle>
            <DialogDescription>
              Simple checklist for eSSL / ZKTeco machines. Follow in order.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3">
            {SETUP_STEPS.map((step, i) => (
              <li
                key={step.title}
                className="flex gap-3 rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-[12px] font-bold text-white">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-zinc-50">
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600 dark:text-zinc-400">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div className="rounded-xl border border-slate-200/80 p-3 text-[12px] dark:border-white/10">
            <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-zinc-50">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
              Machine Cloud Server (exact values)
            </p>
            <ul className="space-y-1 font-mono text-[11px] text-slate-600 dark:text-zinc-300">
              <li>Mode = ADMS</li>
              <li>Domain = ON</li>
              <li>Address = api.feezo.app</li>
              <li>Port = 80</li>
              <li>Proxy = OFF</li>
            </ul>
            <p className="mt-2 text-[11px] text-slate-500">
              <strong className="text-slate-700 dark:text-zinc-200">Face devices:</strong> enroll
              Face under User Management for each PIN. Feezo labels verify type{" "}
              <span className="font-mono">15</span> as Face and stores FACE/fdata enrollments when
              the machine uploads them via <span className="font-mono">api.feezo.app</span>.
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
              onClick={() => setGuideOpen(false)}
            >
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Register dialog */}
      <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Register biometric device</DialogTitle>
            <DialogDescription>
              Enter the Serial Number from the machine (Device Info / System). Then open{" "}
              <button
                type="button"
                className="font-medium text-[#0F766E] underline-offset-2 hover:underline"
                onClick={() => {
                  setRegisterOpen(false);
                  setGuideOpen(true);
                }}
              >
                Setup guide
              </button>{" "}
              for Cloud Server settings.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Serial number (SN)</Label>
              <Input
                value={regSn}
                onChange={(e) => setRegSn(e.target.value)}
                className="rounded-xl font-mono uppercase"
                placeholder="e.g. AJD123456789"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Display name (optional)</Label>
              <Input
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                className="rounded-xl"
                placeholder="Main gate"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
              disabled={regBusy}
              onClick={() => void handleRegister()}
            >
              {regBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              Register
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PIN map dialog */}
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Map device PIN</DialogTitle>
            <DialogDescription>
              Link the numeric user ID on the biometric machine to a student or staff member.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Biometric PIN</Label>
              {unmappedPins.length > 0 || deviceUsers.length > 0 ? (
                <Select
                  value={mapPin || undefined}
                  onValueChange={(v) => setMapPin(v)}
                >
                  <SelectTrigger className="rounded-xl font-mono">
                    <SelectValue placeholder="Select PIN…" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from(
                      new Set([
                        ...unmappedPins,
                        ...deviceUsers.map((u) => u.biometricPin),
                        ...(mapPin.trim() ? [mapPin.trim()] : []),
                      ]),
                    )
                      .filter(Boolean)
                      .sort((a, b) => Number(a) - Number(b) || a.localeCompare(b))
                      .map((pin) => (
                        <SelectItem key={pin} value={pin} className="font-mono">
                          {pinWithDeviceName(pin, deviceNameByPin)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={mapPin}
                  onChange={(e) => setMapPin(e.target.value)}
                  className="rounded-xl font-mono"
                  placeholder="e.g. 2"
                />
              )}
              {mapPin.trim() && deviceNameByPin.get(mapPin.trim()) ? (
                <p className="text-[12px] text-slate-500 dark:text-zinc-400">
                  Device name:{" "}
                  <span className="font-medium text-slate-700 dark:text-zinc-200">
                    {deviceNameByPin.get(mapPin.trim())}
                  </span>
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={mapType}
                onValueChange={(v) => {
                  setMapType(v === "staff" ? "staff" : "student");
                  setMapEntityId("");
                }}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Person</Label>
              <Select value={mapEntityId || undefined} onValueChange={setMapEntityId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {entityOptions.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
              disabled={mapBusy}
              onClick={() => void handleMapBind()}
            >
              {mapBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              Save mapping
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
