import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import { MapPin, Map as MapIcon, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type LocationValue = {
  label: string;
  lat: number | null;
  lng: number | null;
};

export function hasLocationCoords(lat: number | null, lng: number | null): boolean {
  return lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng);
}

/** Map label + pin required before saving a transport route point. */
export function isResolvedMapLocation(
  label: string,
  lat: number | null,
  lng: number | null,
): boolean {
  return label.trim().length > 0 && hasLocationCoords(lat, lng);
}

export function transportMapPointErrors(
  mapFrom: string,
  mapTo: string,
  fromLat: number | null,
  fromLng: number | null,
  toLat: number | null,
  toLng: number | null,
): { mapFrom?: string; mapTo?: string } {
  const errors: { mapFrom?: string; mapTo?: string } = {};
  const from = mapFrom.trim();
  const to = mapTo.trim();
  if (!from) errors.mapFrom = "Pickup hub is required";
  else if (!hasLocationCoords(fromLat, fromLng)) {
    errors.mapFrom = "Select pickup from search results or the map";
  }
  if (!to) errors.mapTo = "Destination is required";
  else if (!hasLocationCoords(toLat, toLng)) {
    errors.mapTo = "Select destination from search results or the map";
  }
  return errors;
}

type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
};

type LocationPickerProps = {
  label: string;
  value: string;
  lat: number | null;
  lng: number | null;
  onChange: (next: LocationValue) => void;
  placeholder?: string;
  autoFocus?: boolean;
  error?: string | null;
  /** Fired when the text field loses focus (for parent validation). */
  onBlurField?: () => void;
};

const NOMINATIM_HEADERS = {
  Accept: "application/json",
  "Accept-Language": "en",
};

const DEFAULT_CENTER: [number, number] = [20.5937, 78.9629]; // India
const DEFAULT_ZOOM = 5;
const PINNED_ZOOM = 15;

const searchCache = new Map<string, NominatimResult[]>();

function formatCoords(lat: number, lng: number) {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

function pinIconHtml() {
  return `<div style="width:28px;height:28px;margin-left:-14px;margin-top:-28px;display:flex;align-items:center;justify-content:center;">
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/>
      <circle cx="12" cy="10" r="3" fill="#fff" stroke="#111"/>
    </svg>
  </div>`;
}

async function searchPlaces(query: string, signal: AbortSignal): Promise<NominatimResult[]> {
  const key = `in:${query.trim().toLowerCase()}`;
  const cached = searchCache.get(key);
  if (cached) return cached;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "5");
  url.searchParams.set("countrycodes", "in");
  url.searchParams.set("q", query);

  const res = await fetch(url.toString(), { headers: NOMINATIM_HEADERS, signal });
  if (!res.ok) throw new Error("Search failed");
  const data = (await res.json()) as NominatimResult[];
  searchCache.set(key, data);
  return data;
}

async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<string | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));

  const res = await fetch(url.toString(), { headers: NOMINATIM_HEADERS, signal });
  if (!res.ok) return null;
  const data = (await res.json()) as { display_name?: string };
  return data.display_name ?? null;
}

const fieldInvalidClass =
  "border-[#FECACA] focus-visible:border-[#EF4444] focus-visible:ring-[#EF4444]/20";

export function LocationPicker({
  label,
  value,
  lat,
  lng,
  onChange,
  placeholder,
  autoFocus,
  error,
  onBlurField,
}: LocationPickerProps) {
  const listId = useId();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  /** Bumped on manual typing so stale map/reverse-geocode callbacks cannot re-apply pins. */
  const locationEpochRef = useRef(0);
  const coordsRef = useRef({ lat, lng, value });
  coordsRef.current = { lat, lng, value };
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [openSuggestions, setOpenSuggestions] = useState(false);
  const [searching, setSearching] = useState(false);
  const [mapOpen, setMapOpen] = useState(Boolean(lat != null && lng != null));
  const [mapReady, setMapReady] = useState(false);

  const hasPin = hasLocationCoords(lat, lng);

  const applyCoords = useCallback(
    async (nextLat: number, nextLng: number, labelOverride?: string) => {
      const epochAtStart = locationEpochRef.current;
      const commitIfCurrent = (next: LocationValue) => {
        if (locationEpochRef.current !== epochAtStart) return false;
        onChangeRef.current(next);
        return true;
      };
      if (labelOverride) {
        commitIfCurrent({ label: labelOverride, lat: nextLat, lng: nextLng });
        return;
      }
      if (!commitIfCurrent({ label: coordsRef.current.value, lat: nextLat, lng: nextLng })) {
        return;
      }
      reverseAbortRef.current?.abort();
      const controller = new AbortController();
      reverseAbortRef.current = controller;
      try {
        const name = await reverseGeocode(nextLat, nextLng, controller.signal);
        if (
          name &&
          !controller.signal.aborted &&
          locationEpochRef.current === epochAtStart
        ) {
          onChangeRef.current({ label: name, lat: nextLat, lng: nextLng });
        }
      } catch {
        /* ignore abort / network */
      }
    },
    [],
  );

  // Debounced Nominatim search
  useEffect(() => {
    const q = value.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchPlaces(q, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setOpenSuggestions(true);
        }
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 600);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [value]);

  // Create / destroy Leaflet map when panel opens / closes
  useEffect(() => {
    if (!mapOpen) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
      setMapReady(false);
      return;
    }

    let cancelled = false;

    (async () => {
      const L = await import("leaflet");
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !mapContainerRef.current || mapRef.current) return;
      leafletRef.current = L;

      const { lat: curLat, lng: curLng } = coordsRef.current;
      const pinned =
        curLat != null && curLng != null && Number.isFinite(curLat) && Number.isFinite(curLng);
      const center: [number, number] = pinned ? [curLat!, curLng!] : DEFAULT_CENTER;
      const zoom = pinned ? PINNED_ZOOM : DEFAULT_ZOOM;

      const map = L.map(mapContainerRef.current, {
        center,
        zoom,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
        maxZoom: 19,
      }).addTo(map);

      const icon = L.divIcon({
        className: "",
        html: pinIconHtml(),
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });

      const ensureMarker = (mLat: number, mLng: number) => {
        if (markerRef.current) {
          markerRef.current.setLatLng([mLat, mLng]);
          return markerRef.current;
        }
        const marker = L.marker([mLat, mLng], { draggable: true, icon }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          void applyCoords(pos.lat, pos.lng);
        });
        markerRef.current = marker;
        return marker;
      };

      if (pinned) {
        ensureMarker(curLat!, curLng!);
      }

      map.on("click", (e) => {
        const { lat: clickLat, lng: clickLng } = e.latlng;
        ensureMarker(clickLat, clickLng);
        void applyCoords(clickLat, clickLng);
      });

      mapRef.current = map;
      requestAnimationFrame(() => {
        if (cancelled) return;
        map.invalidateSize();
        // Re-read coords in case the user picked a place while Leaflet was loading
        const latest = coordsRef.current;
        const nowPinned =
          latest.lat != null &&
          latest.lng != null &&
          Number.isFinite(latest.lat) &&
          Number.isFinite(latest.lng);
        if (nowPinned) {
          ensureMarker(latest.lat!, latest.lng!);
          map.setView([latest.lat!, latest.lng!], PINNED_ZOOM);
        }
        setMapReady(true);
      });
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, [mapOpen, applyCoords]);

  // Sync marker when lat/lng change from search / clear
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L || !mapOpen || !mapReady) return;

    if (hasPin && lat != null && lng != null) {
      map.invalidateSize();
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        const icon = L.divIcon({
          className: "",
          html: pinIconHtml(),
          iconSize: [28, 28],
          iconAnchor: [14, 28],
        });
        const marker = L.marker([lat, lng], { draggable: true, icon }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          void applyCoords(pos.lat, pos.lng);
        });
        markerRef.current = marker;
      }
      map.setView([lat, lng], PINNED_ZOOM);
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [lat, lng, hasPin, mapOpen, mapReady, applyCoords]);

  useEffect(() => {
    return () => {
      reverseAbortRef.current?.abort();
    };
  }, []);

  const pickSuggestion = (item: NominatimResult) => {
    const nextLat = Number(item.lat);
    const nextLng = Number(item.lon);
    locationEpochRef.current += 1;
    reverseAbortRef.current?.abort();
    onChange({
      label: item.display_name,
      lat: Number.isFinite(nextLat) ? nextLat : null,
      lng: Number.isFinite(nextLng) ? nextLng : null,
    });
    setOpenSuggestions(false);
    setSuggestions([]);
    if (!mapOpen) setMapOpen(true);
  };

  const clearPin = () => {
    locationEpochRef.current += 1;
    reverseAbortRef.current?.abort();
    onChange({ label: value, lat: null, lng: null });
    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  };

  const suggestionsVisible = openSuggestions && (suggestions.length > 0 || searching);

  return (
    <div
      className={cn(
        "space-y-1.5",
        // Raise this picker above the next Map To / fees when suggestions are open
        // (absolute z-index alone loses to the next sibling stacking context).
        suggestionsVisible ? "relative z-40" : "relative z-0",
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <Label className="min-w-0 flex-1 break-words text-[11px] font-semibold uppercase leading-snug tracking-wider text-black/55 dark:text-zinc-400">
          {label}
        </Label>
        <button
          type="button"
          onClick={() => setMapOpen((v) => !v)}
          className={cn(
            "mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-colors",
            mapOpen
              ? "bg-[#0F766E] text-white"
              : "bg-[#F4F4F5] text-black/60 hover:bg-[#E8E8EA] hover:text-black",
          )}
        >
          <MapIcon className="h-3 w-3" />
          {mapOpen ? "Hide map" : "Pick on map"}
        </button>
      </div>

      <div className="relative">
        <Input
          value={value}
          onChange={(e) => {
            locationEpochRef.current += 1;
            reverseAbortRef.current?.abort();
            onChange({ label: e.target.value, lat: null, lng: null });
            setOpenSuggestions(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setOpenSuggestions(true);
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setOpenSuggestions(false);
              onBlurField?.();
            }, 150);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpenSuggestions(false);
          }}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          role="combobox"
          aria-expanded={openSuggestions}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          className={cn(
            "min-w-0",
            error && fieldInvalidClass,
            suggestionsVisible && "rounded-b-none border-b-0",
          )}
        />

        {suggestionsVisible ? (
          <ul
            id={listId}
            role="listbox"
            // Keep in document flow so the list does not paint over the next
            // LocationPicker (Map To) and look like one overlapping field.
            className="relative z-50 max-h-[min(13rem,40vh)] overflow-y-auto overscroll-contain rounded-b-xl rounded-t-none border border-t-0 border-[#E5E5E5] bg-white py-1 shadow-[0_16px_40px_-12px_rgba(15,23,42,0.28)] ring-1 ring-black/[0.04] dark:border-white/10 dark:bg-zinc-950 dark:ring-white/10"
          >
            {searching && suggestions.length === 0 ? (
              <li className="px-3 py-2.5 text-[12px] text-black/45 dark:text-zinc-400">
                Searching…
              </li>
            ) : (
              suggestions.map((item) => (
                <li key={item.place_id} role="option">
                  <button
                    type="button"
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-[12.5px] text-black transition-colors hover:bg-[#F4F4F5] focus-visible:bg-[#F4F4F5] focus-visible:outline-none dark:text-zinc-100 dark:hover:bg-white/10 dark:focus-visible:bg-white/10"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickSuggestion(item)}
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                    <span className="min-w-0 break-words leading-snug [overflow-wrap:anywhere]">
                      {item.display_name}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>

      {error ? (
        <p className="text-[11px] font-medium text-[#EF4444]">{error}</p>
      ) : null}

      {hasPin ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-[#F4F4F5] px-2.5 py-0.5 font-mono text-[10.5px] text-black/70">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{formatCoords(lat!, lng!)}</span>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 gap-1 px-2 text-[10px] text-black/50 hover:text-black"
            onClick={clearPin}
          >
            <X className="h-3 w-3" />
            Clear pin
          </Button>
        </div>
      ) : null}

      {mapOpen ? (
        <div className="relative z-0 overflow-hidden rounded-lg border border-[#E5E5E5] dark:border-white/10">
          <div
            ref={mapContainerRef}
            className="h-[min(180px,36vw)] min-h-[140px] w-full bg-[#F4F4F5] sm:h-[180px] dark:bg-zinc-900"
            aria-label={`${label} map`}
          />
          <div className="border-t border-[#EFEFEF] px-3 py-1.5 text-[10px] text-black/40 dark:border-white/10 dark:text-zinc-500">
            {mapReady ? "Click the map or drag the pin to set location" : "Loading map…"}
          </div>
        </div>
      ) : null}
    </div>
  );
}
