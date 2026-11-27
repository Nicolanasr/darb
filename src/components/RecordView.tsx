"use client";

import { useState } from "react";
import {
  Crosshair,
  Download,
  Layers,
  MapPinPlus,
  Play,
  Radio,
  Square,
  Upload,
  X,
} from "lucide-react";
import DarbMap from "@/components/DarbMap";
import { downloadGpxFile } from "@/lib/gpx";
import { LANDMARK_META } from "@/lib/landmarks";
import type { Landmark, LandmarkType, MapLayer, Spot } from "@/lib/types";

interface RecordViewProps {
  spots: Spot[];
  mapLayer: MapLayer;
  userPosition: [number, number] | null;
  flyToUserTick: number;
  recording: boolean;
  simulatingGps: boolean;
  recordedTrack: [number, number][];
  recordedCheckpoints: Landmark[];
  recordedDistanceKm: number;
  elapsedSeconds: number;
  gpsError: string | null;
  onLocateMe: () => void;
  onCycleMapLayer: () => void;
  onToggleSimulateGps: () => void;
  onToggleRecording: () => void;
  onAddCheckpoint: (checkpoint: Landmark) => void;
  onOpenUpload: () => void;
}

const LAYER_LABELS: Record<MapLayer, string> = {
  topo: "Topo",
  satellite: "Sat",
  street: "Street",
};

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export default function RecordView({
  spots,
  mapLayer,
  userPosition,
  flyToUserTick,
  recording,
  simulatingGps,
  recordedTrack,
  recordedCheckpoints,
  recordedDistanceKm,
  elapsedSeconds,
  gpsError,
  onLocateMe,
  onCycleMapLayer,
  onToggleSimulateGps,
  onToggleRecording,
  onAddCheckpoint,
  onOpenUpload,
}: RecordViewProps) {
  const [cpModalOpen, setCpModalOpen] = useState(false);
  const [cpName, setCpName] = useState("");
  const [cpType, setCpType] = useState<LandmarkType>("viewpoint");
  const [cpDesc, setCpDesc] = useState("");
  const [cpImg, setCpImg] = useState("");

  function handleCheckpointPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCpImg(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSaveCheckpoint(e: React.FormEvent) {
    e.preventDefault();
    const coords =
      userPosition ??
      recordedTrack[recordedTrack.length - 1] ?? [35.9242, 34.2055];
    onAddCheckpoint({
      id: `cp-${Date.now()}`,
      name: cpName.trim() || LANDMARK_META[cpType].label,
      type: cpType,
      description: cpDesc.trim() || undefined,
      imageUrl: cpImg.trim() || undefined,
      coordinates: coords,
    });
    setCpName("");
    setCpDesc("");
    setCpImg("");
    setCpModalOpen(false);
  }

  return (
    <div className="relative flex h-full flex-col bg-[#090b0a]">
      {/* Live Map Viewport */}
      <div className="relative min-h-0 flex-1">
        <DarbMap
          spots={spots}
          selectedSpot={null}
          walkingSpot={null}
          extraCheckpoints={recordedCheckpoints}
          onSelectSpot={() => {}}
          mapLayer={mapLayer}
          userPosition={userPosition}
          recordedTrack={recordedTrack}
          flyToUserTick={flyToUserTick}
        />

        {/* Top Status Pill */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium shadow-lg backdrop-blur-md ${
              recording
                ? "border-rose-500/50 bg-rose-950/90 text-rose-200"
                : "border-zinc-800 bg-[#090b0a]/90 text-zinc-300"
            }`}
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                recording ? "animate-pulse text-rose-400" : "text-zinc-400"
              }`}
            />
            {recording
              ? `Recording (${recordedCheckpoints.length} pts)`
              : "GPS Standby"}
          </span>

          <div className="pointer-events-auto flex gap-1.5">
            <button
              onClick={onToggleSimulateGps}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium shadow-lg backdrop-blur-md ${
                simulatingGps
                  ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                  : "border-zinc-800 bg-[#090b0a]/90 text-zinc-200"
              }`}
            >
              {simulatingGps ? "Sim: ON" : "Fake GPS"}
            </button>
            <button
              onClick={onCycleMapLayer}
              className="flex items-center gap-1 rounded-full border border-zinc-800 bg-[#090b0a]/90 px-2.5 py-1 text-xs font-medium text-zinc-200 shadow-lg backdrop-blur-md"
            >
              <Layers className="h-3.5 w-3.5 text-[#c6f135]" />
              {LAYER_LABELS[mapLayer]}
            </button>
            <button
              onClick={onLocateMe}
              className="flex items-center gap-1 rounded-full border border-zinc-800 bg-[#090b0a]/90 px-2.5 py-1 text-xs font-medium text-zinc-200 shadow-lg backdrop-blur-md"
            >
              <Crosshair className="h-3.5 w-3.5 text-blue-400" />
              Locate
            </button>
          </div>
        </div>

        {gpsError && (
          <div className="absolute inset-x-3 bottom-3 z-10 rounded-xl border border-rose-500/40 bg-rose-950/95 px-3 py-2 text-xs text-rose-200 shadow-lg">
            GPS: {gpsError}
          </div>
        )}
      </div>

      {/* Bottom Telemetry & Controls Dock */}
      <div className="shrink-0 border-t border-zinc-800/80 bg-[#090b0a] p-4">
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-zinc-800/80 bg-[#141815] p-3 text-center">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Time
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
              {formatDuration(elapsedSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Distance
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#c6f135]">
              {recordedDistanceKm.toFixed(2)} km
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Checkpoints
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
              {recordedCheckpoints.length}
            </div>
          </div>
        </div>

        {recording ? (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setCpModalOpen(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#c6f135]/40 bg-[#c6f135]/15 py-3.5 text-sm font-semibold text-[#c6f135] hover:bg-[#c6f135]/25"
            >
              <MapPinPlus className="h-4 w-4" />
              Checkpoint
            </button>
            <button
              type="button"
              onClick={onToggleRecording}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-sm font-semibold text-white hover:bg-rose-500"
            >
              <Square className="h-4 w-4 fill-current" />
              Stop &amp; Save
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleRecording}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#c6f135] py-3.5 text-sm font-semibold text-zinc-950 transition hover:bg-[#d4f75c] active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Live GPS Recording
          </button>
        )}

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            onClick={onOpenUpload}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-[#141815] py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <Upload className="h-4 w-4 text-[#c6f135]" />
            Import .GPX
          </button>
          <button
            disabled={recordedTrack.length < 2}
            onClick={() =>
              downloadGpxFile(
                "darb-recorded-track",
                recordedTrack,
                recordedCheckpoints
              )
            }
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-[#141815] py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-[#c6f135]" />
            Export Last GPX
          </button>
        </div>
      </div>

      {/* Quick Checkpoint Modal */}
      {cpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-xs sm:items-center">
          <form
            onSubmit={handleSaveCheckpoint}
            className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-[#0c0f0d] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Add Checkpoint at Current GPS
              </h3>
              <button
                type="button"
                onClick={() => setCpModalOpen(false)}
                className="rounded-full p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {(Object.keys(LANDMARK_META) as LandmarkType[]).map((type) => {
                const meta = LANDMARK_META[type];
                const Icon = meta.Icon;
                const active = cpType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setCpType(type)}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                      active
                        ? "border-[#c6f135] bg-[#c6f135]/15 text-[#c6f135]"
                        : "border-zinc-800 bg-[#141815] text-zinc-300"
                    }`}
                  >
                    <Icon className="h-3 w-3" style={{ color: meta.color }} />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            <input
              required
              autoFocus
              value={cpName}
              onChange={(e) => setCpName(e.target.value)}
              placeholder="Checkpoint name (e.g. Ain Spring)"
              className="mt-3 w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs text-white outline-none focus:border-[#c6f135]/60"
            />
            <input
              value={cpDesc}
              onChange={(e) => setCpDesc(e.target.value)}
              placeholder="Short note (optional)"
              className="mt-2 w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs text-white outline-none"
            />

            <div className="mt-2 flex items-center gap-2">
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-700 bg-[#141815] py-2 text-xs font-medium text-zinc-200 hover:border-[#c6f135]">
                <Upload className="h-3.5 w-3.5 text-[#c6f135]" />
                {cpImg ? "Change Photo" : "Add / Take Photo"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleCheckpointPhoto}
                  className="hidden"
                />
              </label>
              {cpImg && (
                <button
                  type="button"
                  onClick={() => setCpImg("")}
                  className="rounded-xl border border-zinc-800 bg-[#141815] px-2.5 py-2 text-[11px] text-rose-400"
                >
                  Remove
                </button>
              )}
            </div>

            {cpImg && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cpImg}
                alt="Checkpoint preview"
                className="mt-2 h-24 w-full rounded-xl border border-zinc-800 object-cover"
              />
            )}

            <button
              type="submit"
              className="mt-3 w-full rounded-2xl bg-[#c6f135] py-2.5 text-xs font-semibold text-zinc-950"
            >
              Drop Checkpoint
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
