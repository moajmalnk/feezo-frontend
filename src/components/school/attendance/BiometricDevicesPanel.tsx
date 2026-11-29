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
  apiBiometricPunches,
  apiBiometricRealtime,
  apiBiometricRegisterDevice,
  apiBiometricUserMapBind,
  apiBiometricUserMapDelete,
  apiBiometricUserMapList,
  type BiometricDevice,
  type BiometricPunch,
  type BiometricServerInfo,
  type BiometricUserMap,
} from "@/lib/api/biometric";
import { todayYmd } from "@/lib/student-attendance";
import { useTenantStore } from "@/lib/tenant-store";
import { cn, glassCardClass } from "@/lib/utils";

function formatTime(iso: string): string {
  try {
    const d = new Date(iso.replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

function VerifyBadge({ label }: { label: string }) {
  const lower = label.toLowerCase();
  const isCard = lower.includes("card");
  const isFinger = lower.includes("finger");
  const Icon = isCard ? CreditCard : Fingerprint;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        isCard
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
    body: "Plug the machine into your router. Set DHCP ON. Note the LAN IP (e.g. 192.168.1.9).",
  },
  {
    title: "Cloud Server (on machine)",
    body: "Mode ADMS · Domain ON · Address api.feezo.app · Port 80 · Proxy OFF. Skip HTTPS if the menu has no SSL option.",
  },
  {
    title: "Sync punches",
    body: "Punch finger/card on the machine, then click Sync. Feezo queues the pull on api.feezo.app — wait 1–2 minutes and Refresh.",
  },
  {
    title: "Map PINs",
    body: "Each User ID on the machine (PIN) must be mapped to a student or staff so names appear in reports.",
  },
] as const;

export function BiometricDevicesPanel() {
  const { activeStudents, activeStaff } = useTenantStore();
  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState<BiometricDevice[]>([]);
  const [server, setServer] = useState<BiometricServerInfo | null>(null);
  const [liveFeed, setLiveFeed] = useState<BiometricPunch[]>([]);
  const [sinceId, setSinceId] = useState(0);
  const [maps, setMaps] = useState<BiometricUserMap[]>([]);

  const [from, setFrom] = useState(todayYmd());
  const [to, setTo] = useState(todayYmd());
  const [search, setSearch] = useState("");
  const [punchState, setPunchState] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<BiometricPunch[]>([]);
  const [total, setTotal] = useState(0);
  const [logsBusy, setLogsBusy] = useState(false);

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
  const [guideOpen, setGuideOpen] = useState(false);

  const pageSize = 25;

  const loadDevices = useCallback(async () => {
    const data = await apiBiometricDevices();
    setDevices(data.devices);
    setServer(data.server);
  }, []);

  const loadMaps = useCallback(async () => {
    const data = await apiBiometricUserMapList();
    setMaps(data.items);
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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await Promise.all([loadDevices(), loadMaps()]);
        if (!cancelled) {
          const rt = await apiBiometricRealtime(0);
          setLiveFeed(rt.items.slice().reverse());
          setSinceId(rt.latestId);
          if (rt.devices.length) setDevices(rt.devices);
        }
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof Error ? e.message : "Failed to load devices");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadDevices, loadMaps]);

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
    return Array.from(pins).sort();
  }, [maps, liveFeed, logs]);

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

  async function handleSyncPunches(sn: string) {
    setSyncBusySn(sn);
    try {
      // Production Feezo API only (api.feezo.app) — queues ADMS pull on the server.
      await apiBiometricCommand({ serialNumber: sn, action: "PULL_LOGS" });
      toast.success("Sync queued on Feezo", {
        description:
          "Waiting for the machine to upload. Punch again if needed, then Refresh in 1–2 minutes.",
        duration: 8000,
      });
      await Promise.all([loadDevices(), loadLogs()]);
      const rt = await apiBiometricRealtime(0);
      setLiveFeed(rt.items.slice().reverse());
      setSinceId(rt.latestId);
      if (rt.devices.length) setDevices(rt.devices);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setSyncBusySn(null);
    }
  }

  function exportCsv() {
    const header = [
      "Time",
      "PIN",
      "Name",
      "State",
      "Verify",
      "Device",
    ];
    const lines = logs.map((p) =>
      [
        p.punchTime,
        p.biometricPin,
        p.entityName ?? "",
        p.punchStateLabel,
        p.verifyTypeLabel,
        p.deviceSn,
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(","),
    );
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
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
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
              onClick={() => {
                void loadDevices();
                void loadLogs();
                void apiBiometricRealtime(0).then((rt) => {
                  setLiveFeed(rt.items.slice().reverse());
                  setSinceId(rt.latestId);
                  if (rt.devices.length) setDevices(rt.devices);
                });
              }}
            >
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
              Refresh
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
              Sync punches
            </Button>
          ) : null}
          <p className="text-[12px] leading-snug text-slate-500 dark:text-zinc-400">
            Sync queues a pull on <span className="font-medium text-slate-700 dark:text-zinc-200">api.feezo.app</span>.
            Punch on the machine, wait 1–2 minutes, then Refresh.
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
            <span className="font-mono font-semibold">{unmappedPins.join(", ")}</span> —
            names stay blank until mapped.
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
            Map PIN {unmappedPins[0]}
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
              Device is registered — waiting for new punches in Feezo
            </p>
            <p className="text-slate-600 dark:text-zinc-400">
              A punch on the machine stays local until Feezo receives it. Click{" "}
              <strong>Sync punches</strong>, wait 1–2 minutes, then Refresh. Idle ≠
              machine powered off.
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
                        {p.entityName || `PIN ${p.biometricPin}`}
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
                      <td className="py-1.5 font-mono">{m.biometricPin}</td>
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
                <SelectItem value="all">All</SelectItem>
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
                    <td className="px-2 py-2 font-mono text-[12px]">{p.biometricPin}</td>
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
                          Map name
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
              All sync goes through production <span className="font-mono">api.feezo.app</span>.
              Keep the machine on Ethernet with internet access.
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
              <Input
                value={mapPin}
                onChange={(e) => setMapPin(e.target.value)}
                className="rounded-xl font-mono"
                placeholder="e.g. 1001"
              />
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
