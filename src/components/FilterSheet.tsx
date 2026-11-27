"use client";

import { RotateCcw, X } from "lucide-react";
import type { Difficulty, SpotCategory } from "@/lib/types";

export type LengthBucket = "short" | "medium" | "long";

export interface ExploreFilterState {
  categories: SpotCategory[];
  difficulties: Difficulty[];
  lengths: LengthBucket[];
  regions: string[];
}

export const EMPTY_FILTERS: ExploreFilterState = {
  categories: [],
  difficulties: [],
  lengths: [],
  regions: [],
};

interface FilterSheetProps {
  open: boolean;
  filters: ExploreFilterState;
  availableRegions: string[];
  matchCount: number;
  onChange: (next: ExploreFilterState) => void;
  onClose: () => void;
}

function toggleItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function FilterSheet({
  open,
  filters,
  availableRegions,
  matchCount,
  onChange,
  onClose,
}: FilterSheetProps) {
  if (!open) return null;

  const activeCount =
    filters.categories.length +
    filters.difficulties.length +
    filters.lengths.length +
    filters.regions.length;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-zinc-800/90 bg-[#0c0f0d] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Filter Routes</h2>
            <p className="text-xs text-zinc-400">
              Select multiple options to narrow results
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close filters"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-800 bg-[#141815] text-zinc-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Sections */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Activity Type */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Activity Type
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(
                [
                  { id: "hiking", label: "Hiking" },
                  { id: "4x4", label: "4x4 / Overland" },
                  { id: "camping", label: "Camping" },
                ] as const
              ).map(({ id, label }) => {
                const selected = filters.categories.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        categories: toggleItem(filters.categories, id),
                      })
                    }
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                        : "border-zinc-800 bg-[#141815] text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Difficulty
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(["Easy", "Moderate", "Hard"] as const).map((diff) => {
                const selected = filters.difficulties.includes(diff);
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        difficulties: toggleItem(filters.difficulties, diff),
                      })
                    }
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                        : "border-zinc-800 bg-[#141815] text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {diff}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Length */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Trail Length
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(
                [
                  { id: "short", label: "Short (< 5 km)" },
                  { id: "medium", label: "Medium (5–10 km)" },
                  { id: "long", label: "Long (10+ km)" },
                ] as const
              ).map(({ id, label }) => {
                const selected = filters.lengths.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        lengths: toggleItem(filters.lengths, id),
                      })
                    }
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                        : "border-zinc-800 bg-[#141815] text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Regions / Cities */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Cities &amp; Regions
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {availableRegions.map((reg) => {
                const selected = filters.regions.includes(reg);
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        regions: toggleItem(filters.regions, reg),
                      })
                    }
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                        : "border-zinc-800 bg-[#141815] text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {reg}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center gap-2.5 border-t border-zinc-800/80 bg-[#0c0f0d] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={() => onChange(EMPTY_FILTERS)}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-zinc-800 bg-[#141815] px-4 py-3 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl bg-[#c6f135] py-3 text-sm font-semibold text-zinc-950 hover:bg-[#d4f75c]"
          >
            Show {matchCount} {matchCount === 1 ? "Spot" : "Spots"}
          </button>
        </div>
      </div>
    </div>
  );
}
