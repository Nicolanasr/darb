"use client";

import { useState } from "react";
import { Upload, X } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import {
  buildGpx,
  fetchElevationProfile,
  parseGpx,
  totalDistanceKm,
} from "@/lib/gpx";
import { getSupabase } from "@/lib/supabase";
import type { Difficulty, Landmark, Spot, SpotCategory } from "@/lib/types";

interface UploadGpxModalProps {
  user: User | null;
  initialTrack?: [number, number][] | null;
  initialLandmarks?: Landmark[];
  initialDurationMin?: number;
  onClose: () => void;
  onSaved: (spot: Spot) => void;
}

export default function UploadGpxModal({
  user,
  initialTrack,
  initialLandmarks,
  initialDurationMin,
  onClose,
  onSaved,
}: UploadGpxModalProps) {
  const hasInitialTrack = Boolean(initialTrack && initialTrack.length >= 2);
  const [name, setName] = useState("");
  const [region, setRegion] = useState("");
  const [category, setCategory] = useState<SpotCategory>("hiking");
  const [difficulty, setDifficulty] = useState<Difficulty>("Moderate");
  const [clearanceNote, setClearanceNote] = useState("");
  const [description, setDescription] = useState("");
  const [coordinates, setCoordinates] = useState<[number, number][]>(
    hasInitialTrack && initialTrack ? initialTrack : []
  );
  const [distanceKm, setDistanceKm] = useState(
    hasInitialTrack && initialTrack ? totalDistanceKm(initialTrack) : 0
  );
  const [elevationGainM, setElevationGainM] = useState(0);
  const [elevationProfile, setElevationProfile] = useState<number[]>([]);
  const [landmarks, setLandmarks] = useState<Landmark[]>(
    initialLandmarks ?? []
  );
  const [rawGpx, setRawGpx] = useState<string | null>(
    hasInitialTrack && initialTrack
      ? buildGpx("Recorded Lebanon Track", initialTrack, initialLandmarks)
      : null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseGpx(text);
      setCoordinates(parsed.coordinates);
      setDistanceKm(parsed.distanceKm);
      setElevationGainM(parsed.elevationGainM);
      setElevationProfile(parsed.elevationProfile);
      setLandmarks(parsed.landmarks);
      setName((prev) => prev || parsed.name);
      setRawGpx(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse GPX.");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (coordinates.length === 0) {
      setError("Please upload a .gpx file first.");
      return;
    }

    setSaving(true);
    setError(null);

    let finalProfile = elevationProfile;
    let finalGainM = elevationGainM;
    if (finalProfile.length < 2 && coordinates.length >= 2) {
      const fetched = await fetchElevationProfile(coordinates);
      if (fetched.profile.length >= 2) {
        finalProfile = fetched.profile;
        finalGainM = fetched.gainM;
      }
    }

    const center = coordinates[Math.floor(coordinates.length / 2)];
    const cleanName = name.trim() || "Untitled Route";
    const cleanRegion = region.trim() || "Lebanon";

    const newSpot: Spot = {
      id: `local-${Date.now()}`,
      name: cleanName,
      region: cleanRegion,
      category,
      difficulty,
      distanceKm,
      elevationGainM: finalGainM,
      durationMin: initialDurationMin,
      clearanceNote: clearanceNote.trim() || undefined,
      description:
        description.trim() || "Community uploaded GPX route in Lebanon.",
      elevationProfile: finalProfile.length >= 2 ? finalProfile : undefined,
      landmarks: landmarks.length > 0 ? landmarks : undefined,
      center,
      coordinates,
      isUserUploaded: true,
      createdBy: user?.id,
    };

    try {
      const supabase = getSupabase();
      if (supabase && user) {
        let gpxStoragePath: string | null = null;
        if (rawGpx) {
          const path = `${user.id}/${Date.now()}.gpx`;
          const { error: uploadErr } = await supabase.storage
            .from("gpx-files")
            .upload(path, new Blob([rawGpx], { type: "application/gpx+xml" }));
          if (!uploadErr) gpxStoragePath = path;
        }

        const { data, error: insertErr } = await supabase
          .from("spots")
          .insert({
            name: newSpot.name,
            region: newSpot.region,
            category: newSpot.category,
            difficulty: newSpot.difficulty,
            distance_km: newSpot.distanceKm,
            elevation_gain_m: newSpot.elevationGainM,
            clearance_note: newSpot.clearanceNote ?? null,
            description: newSpot.description,
            center: newSpot.center,
            coordinates: newSpot.coordinates,
            gpx_storage_path: gpxStoragePath,
            created_by: user.id,
          })
          .select("id")
          .single();

        if (insertErr) throw insertErr;
        if (data?.id) newSpot.id = data.id;
      }

      onSaved(newSpot);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save route.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {initialTrack ? "Save Recorded Track" : "Upload GPX Route"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          {!initialTrack && (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 p-4 text-center hover:border-emerald-500">
              <Upload className="mb-1.5 h-5 w-5 text-emerald-400" />
              <span className="text-xs font-medium text-zinc-200">
                Choose a .gpx file
              </span>
              <input
                type="file"
                accept=".gpx,application/gpx+xml,text/xml"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}

          {coordinates.length > 0 && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              Loaded {coordinates.length} GPS points · {distanceKm} km · +
              {elevationGainM} m
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-zinc-400">Title</label>
            <input
              required
              autoFocus={hasInitialTrack}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                hasInitialTrack
                  ? "Name your recorded track (e.g. Ehden Loop)"
                  : "e.g. Laqlouq Sunset 4x4 Loop"
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Region</label>
              <input
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="e.g. Batroun"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SpotCategory)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              >
                <option value="hiking">Hiking</option>
                <option value="4x4">4x4 / Overland</option>
                <option value="camping">Camping</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            >
              <option value="Easy">Easy</option>
              <option value="Moderate">Moderate</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          {category !== "hiking" && (
            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                4x4 / Access Note (optional)
              </label>
              <input
                value={clearanceNote}
                onChange={(e) => setClearanceNote(e.target.value)}
                placeholder="e.g. High-clearance 4x4 needed after rain"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Trail conditions, water sources, best season..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          {!user && (
            <p className="text-[11px] text-zinc-400">
              Not signed in: route will be saved to your current browser
              session. Sign in to persist to Supabase.
            </p>
          )}

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={saving || coordinates.length === 0}
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save to Darb Map"}
          </button>
        </form>
      </div>
    </div>
  );
}
