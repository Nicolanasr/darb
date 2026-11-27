"use client";

import { useRef, useState } from "react";
import {
  Bookmark,
  ChevronRight,
  Compass,
  MapPin,
  Mountain,
  Pencil,
  Search,
  SlidersHorizontal,
  Tent,
  Trash2,
  Truck,
} from "lucide-react";
import { haversineKm } from "@/lib/gpx";
import type { Spot, SpotCategory } from "@/lib/types";

export type ExploreFilter = "all" | "nearby" | "saved" | "offline" | SpotCategory;

interface ExploreViewProps {
  spots: Spot[];
  category: ExploreFilter;
  onCategoryChange: (cat: ExploreFilter) => void;
  bookmarkedIds: Set<string>;
  offlineIds: Set<string>;
  userPosition: [number, number] | null;
  onRequestLocation: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  activeFilterCount: number;
  canManage: boolean;
  onOpenFilters: () => void;
  onSelectSpot: (spot: Spot) => void;
  onEditSpot: (spot: Spot) => void;
  onDeleteSpot: (spotId: string) => void;
  onOpenMap: () => void;
}

const CATEGORY_ICON = {
  hiking: Mountain,
  "4x4": Truck,
  camping: Tent,
} as const;

const CATEGORY_ACCENT = {
  hiking: "text-[#c6f135] bg-[#c6f135]/10 border-[#c6f135]/25",
  "4x4": "text-amber-300 bg-amber-400/10 border-amber-400/25",
  camping: "text-sky-300 bg-sky-400/10 border-sky-400/25",
} as const;

export default function ExploreView({
  spots,
  category,
  onCategoryChange,
  bookmarkedIds,
  offlineIds,
  userPosition,
  onRequestLocation,
  query,
  onQueryChange,
  activeFilterCount,
  canManage,
  onOpenFilters,
  onSelectSpot,
  onEditSpot,
  onDeleteSpot,
  onOpenMap,
}: ExploreViewProps) {
  const [confirmDeleteSpot, setConfirmDeleteSpot] = useState<Spot | null>(null);
  const [swipingId, setSwipingId] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const dragStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  const featured = spots[0];

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#090b0a] pb-24">
      {/* Header */}
      <div className="px-4 pt-5 pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.svg"
              alt="Darb logo"
              className="h-9 w-9 rounded-xl"
            />
            <div>
              <p className="text-[10px] font-medium uppercase tracking-widest text-zinc-500">
                Lebanon Outdoors
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-white">
                Explore <span className="text-[#c6f135]">Darb</span>
              </h1>
            </div>
          </div>
          <button
            onClick={onOpenMap}
            className="flex items-center gap-1.5 rounded-full border border-zinc-800 bg-[#141815] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <Compass className="h-3.5 w-3.5 text-[#c6f135]" />
            Map View
          </button>
        </div>

        {/* Search + Filter Button */}
        <div className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search Tannourine, Sannine, Akoura..."
              className="w-full rounded-2xl border border-zinc-800/90 bg-[#141815] py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#c6f135]/60"
            />
          </div>
          <button
            type="button"
            onClick={onOpenFilters}
            aria-label="Open filters"
            className={`relative flex h-[42px] shrink-0 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-medium transition ${
              activeFilterCount > 0
                ? "border-[#c6f135] bg-[#c6f135]/15 text-[#c6f135]"
                : "border-zinc-800/90 bg-[#141815] text-zinc-200 hover:bg-zinc-800"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c6f135] px-1 font-mono text-[10px] font-bold text-zinc-950">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Filter Chips */}
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {(
            [
              { id: "all", label: "All Spots" },
              { id: "nearby", label: "Nearby" },
              { id: "hiking", label: "Hiking" },
              { id: "4x4", label: "4x4 Overland" },
              { id: "camping", label: "Camping" },
              { id: "saved", label: `Saved (${bookmarkedIds.size})` },
              { id: "offline", label: `Offline (${offlineIds.size})` },
            ] as const
          ).map((chip) => {
            const active = category === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => {
                  if (chip.id === "nearby" && !userPosition) {
                    onRequestLocation();
                  }
                  onCategoryChange(chip.id);
                }}
                className={`flex shrink-0 items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                    : "border-zinc-800 bg-[#141815] text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                {chip.id === "nearby" && <MapPin className="h-3 w-3" />}
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Featured Card */}
      {featured && !query && category !== "saved" && (
        <div className="px-4 pt-1">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Featured Route
            </span>
            <span className="text-[11px] text-zinc-500">
              {featured.igHandle ?? "Verified GPX"}
            </span>
          </div>
          <button
            onClick={() => onSelectSpot(featured)}
            className="relative w-full overflow-hidden rounded-3xl border border-zinc-800/90 bg-[#121914] p-4 text-left transition active:scale-[0.99]"
          >
            {featured.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={featured.imageUrl}
                alt={featured.name}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b0a] via-[#090b0a]/55 to-black/25" />

            <div className="relative flex items-start justify-between gap-2">
              <span className="rounded-full border border-[#c6f135]/30 bg-[#c6f135]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#c6f135] backdrop-blur-md">
                {featured.region}
              </span>
              <span className="font-mono text-xs tabular-nums text-zinc-200">
                {featured.distanceKm} km · +{featured.elevationGainM} m
              </span>
            </div>
            <h2 className="relative mt-10 text-lg font-semibold text-white">
              {featured.name}
            </h2>
            <p className="relative mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300">
              {featured.description}
            </p>
          </button>
        </div>
      )}

      {/* List */}
      <div className="mt-5 px-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Routes &amp; Spots ({spots.length})
          </span>
          {canManage && (
            <span className="text-[10px] text-zinc-500">
              Swipe → Edit · ← Delete
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          {spots.map((spot) => {
            const Icon = CATEGORY_ICON[spot.category];
            const saved = bookmarkedIds.has(spot.id);
            const offset = swipingId === spot.id ? swipeOffset : 0;

            return (
              <div
                key={spot.id}
                className="relative overflow-hidden rounded-2xl"
              >
                {canManage && (
                  <div className="absolute inset-0 flex items-center justify-between rounded-2xl bg-zinc-900 px-4">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#c6f135]">
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-400">
                      Delete
                      <Trash2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  style={{
                    transform: `translateX(${offset}px)`,
                    transition:
                      swipingId === spot.id ? "none" : "transform 180ms ease-out",
                  }}
                  onPointerDown={(e) => {
                    if (!canManage) return;
                    dragStartXRef.current = e.clientX;
                    didSwipeRef.current = false;
                    setSwipingId(spot.id);
                  }}
                  onPointerMove={(e) => {
                    if (!canManage || dragStartXRef.current === null) return;
                    const dx = e.clientX - dragStartXRef.current;
                    if (Math.abs(dx) > 8) didSwipeRef.current = true;
                    setSwipeOffset(Math.max(-96, Math.min(96, dx)));
                  }}
                  onPointerUp={() => {
                    if (!canManage) return;
                    if (swipeOffset > 55) {
                      onEditSpot(spot);
                    } else if (swipeOffset < -55) {
                      setConfirmDeleteSpot(spot);
                    }
                    dragStartXRef.current = null;
                    setSwipingId(null);
                    setSwipeOffset(0);
                  }}
                  onPointerCancel={() => {
                    dragStartXRef.current = null;
                    setSwipingId(null);
                    setSwipeOffset(0);
                  }}
                  onClick={() => {
                    if (didSwipeRef.current) {
                      didSwipeRef.current = false;
                      return;
                    }
                    onSelectSpot(spot);
                  }}
                  className="relative flex w-full items-center gap-3 rounded-2xl border border-zinc-800/80 bg-[#141815] p-2.5 text-left transition hover:border-zinc-700"
                >
                  {spot.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={spot.imageUrl}
                      alt={spot.name}
                      className="h-12 w-12 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${
                        CATEGORY_ACCENT[spot.category]
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-white">
                        {spot.name}
                      </span>
                      {saved && (
                        <Bookmark className="h-3 w-3 shrink-0 fill-[#c6f135] text-[#c6f135]" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
                      <span>{spot.region}</span>
                      <span>·</span>
                      <span>{spot.difficulty}</span>
                      {userPosition && (
                        <>
                          <span>·</span>
                          <span className="text-[#c6f135]">
                            {Math.round(haversineKm(userPosition, spot.center))}{" "}
                            km away
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right font-mono text-xs tabular-nums">
                      <div className="font-semibold text-zinc-200">
                        {spot.distanceKm} km
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        +{spot.elevationGainM} m
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-zinc-600" />
                  </div>
                </button>
              </div>
            );
          })}

          {spots.length === 0 && (
            <div className="rounded-2xl border border-zinc-800 bg-[#141815] p-6 text-center text-sm text-zinc-400">
              {category === "saved"
                ? "No saved trails yet. Tap the bookmark icon on any spot."
                : `No trails or spots match "${query}".`}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteSpot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-3xl border border-zinc-800 bg-[#0c0f0d] p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-white">
              Delete Track?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Are you sure you want to delete{" "}
              <strong className="text-zinc-200">
                {confirmDeleteSpot.name}
              </strong>
              ? This action cannot be undone.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteSpot(null)}
                className="flex-1 rounded-xl border border-zinc-800 bg-[#141815] py-2.5 text-xs font-medium text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSpot(confirmDeleteSpot.id);
                  setConfirmDeleteSpot(null);
                }}
                className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
