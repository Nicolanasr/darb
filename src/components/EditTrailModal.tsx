"use client";

import { useState } from "react";
import { Plus, Trash2, Upload, X } from "lucide-react";
import type {
  Difficulty,
  Landmark,
  LandmarkType,
  Spot,
  SpotCategory,
} from "@/lib/types";

interface EditTrailModalProps {
  spot: Spot;
  onClose: () => void;
  onSave: (updated: Spot) => void;
}

export default function EditTrailModal({
  spot,
  onClose,
  onSave,
}: EditTrailModalProps) {
  const [name, setName] = useState(spot.name);
  const [region, setRegion] = useState(spot.region);
  const [category, setCategory] = useState<SpotCategory>(spot.category);
  const [difficulty, setDifficulty] = useState<Difficulty>(spot.difficulty);
  const [distanceKm, setDistanceKm] = useState(String(spot.distanceKm));
  const [elevationGainM, setElevationGainM] = useState(
    String(spot.elevationGainM)
  );
  const [clearanceNote, setClearanceNote] = useState(spot.clearanceNote ?? "");
  const [description, setDescription] = useState(spot.description);
  const [igHandle, setIgHandle] = useState(spot.igHandle ?? "");
  const [igPostUrl, setIgPostUrl] = useState(spot.igPostUrl ?? "");

  const [photos, setPhotos] = useState<string[]>(
    spot.photos && spot.photos.length > 0
      ? spot.photos
      : spot.imageUrl
      ? [spot.imageUrl]
      : []
  );
  const [newPhotoUrl, setNewPhotoUrl] = useState("");

  const [landmarks, setLandmarks] = useState<Landmark[]>(spot.landmarks ?? []);
  const [lmName, setLmName] = useState("");
  const [lmType, setLmType] = useState<LandmarkType>("viewpoint");
  const [lmDesc, setLmDesc] = useState("");
  const [lmImg, setLmImg] = useState("");
  const [lmLat, setLmLat] = useState(String(spot.center[1]));
  const [lmLng, setLmLng] = useState(String(spot.center[0]));

  function handleAddPhotoUrl() {
    const trimmed = newPhotoUrl.trim();
    if (!trimmed) return;
    setPhotos((prev) => [...prev, trimmed]);
    setNewPhotoUrl("");
  }

  function handleLocalImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotos((prev) => [...prev, reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleAddLandmark() {
    if (!lmName.trim()) return;
    const lat = Number(lmLat);
    const lng = Number(lmLng);
    const coords: [number, number] =
      Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : spot.center;

    const next: Landmark = {
      id: `lm-${Date.now()}`,
      name: lmName.trim(),
      type: lmType,
      description: lmDesc.trim() || undefined,
      imageUrl: lmImg.trim() || undefined,
      coordinates: coords,
    };
    setLandmarks((prev) => [...prev, next]);
    setLmName("");
    setLmDesc("");
    setLmImg("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      ...spot,
      name: name.trim() || spot.name,
      region: region.trim() || spot.region,
      category,
      difficulty,
      distanceKm: Number(distanceKm) || 0,
      elevationGainM: Number(elevationGainM) || 0,
      clearanceNote: clearanceNote.trim() || undefined,
      description: description.trim(),
      igHandle: igHandle.trim() || undefined,
      igPostUrl: igPostUrl.trim() || undefined,
      imageUrl: photos[0],
      photos,
      landmarks,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 mx-auto flex h-[100dvh] w-full max-w-md flex-col bg-[#0c0f0d] sm:border-x sm:border-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3.5">
        <h2 className="text-base font-semibold text-white">Edit Trail</h2>
        <button
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-800 bg-[#141815] text-zinc-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex-1 space-y-4 overflow-y-auto p-4 pb-8"
      >
        <div>
          <label className="mb-1 block text-xs text-zinc-400">Title</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-sm text-white outline-none focus:border-[#c6f135]/60"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Region</label>
            <input
              required
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-sm text-white outline-none focus:border-[#c6f135]/60"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Type</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SpotCategory)}
              className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-sm text-white outline-none focus:border-[#c6f135]/60"
            >
              <option value="hiking">Hiking</option>
              <option value="4x4">4x4 Overland</option>
              <option value="camping">Camping</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-2.5 py-2 text-xs text-white outline-none"
            >
              <option value="Easy">Easy</option>
              <option value="Moderate">Moderate</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Distance (km)
            </label>
            <input
              type="number"
              step="0.1"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-2.5 py-2 text-xs text-white outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Elev (m)
            </label>
            <input
              type="number"
              value={elevationGainM}
              onChange={(e) => setElevationGainM(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-2.5 py-2 text-xs text-white outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-sm text-white outline-none focus:border-[#c6f135]/60"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            4x4 / Access Note
          </label>
          <input
            value={clearanceNote}
            onChange={(e) => setClearanceNote(e.target.value)}
            placeholder="Optional clearance or seasonal note"
            className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs text-white outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              IG Handle
            </label>
            <input
              value={igHandle}
              onChange={(e) => setIgHandle(e.target.value)}
              placeholder="@lebanon.trails"
              className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              IG Reel URL
            </label>
            <input
              value={igPostUrl}
              onChange={(e) => setIgPostUrl(e.target.value)}
              placeholder="https://instagram.com/..."
              className="w-full rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs text-white outline-none"
            />
          </div>
        </div>

        {/* Photo Album Editor */}
        <div className="border-t border-zinc-800/80 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Album Photos ({photos.length})
            </h3>
            <label className="flex cursor-pointer items-center gap-1 rounded-full border border-zinc-700 bg-[#141815] px-2.5 py-1 text-[11px] font-medium text-[#c6f135]">
              <Upload className="h-3 w-3" />
              Upload
              <input
                type="file"
                accept="image/*"
                onChange={handleLocalImageUpload}
                className="hidden"
              />
            </label>
          </div>

          {photos.length > 0 && (
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {photos.map((url, idx) => (
                <div
                  key={`${url.slice(0, 30)}-${idx}`}
                  className="relative h-20 overflow-hidden rounded-xl border border-zinc-800"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Album ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-2.5 flex gap-2">
            <input
              value={newPhotoUrl}
              onChange={(e) => setNewPhotoUrl(e.target.value)}
              placeholder="Paste image URL..."
              className="flex-1 rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={handleAddPhotoUrl}
              className="rounded-xl border border-zinc-700 bg-[#141815] px-3 text-xs font-medium text-[#c6f135]"
            >
              Add
            </button>
          </div>
        </div>

        {/* Landmarks Editor */}
        <div className="border-t border-zinc-800/80 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Landmarks ({landmarks.length})
          </h3>

          <div className="mt-2 space-y-2">
            {landmarks.map((lm) => (
              <div
                key={lm.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-white">
                    {lm.name}
                  </div>
                  <div className="text-[11px] capitalize text-zinc-400">
                    {lm.type}
                    {lm.description ? ` · ${lm.description}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setLandmarks((prev) => prev.filter((x) => x.id !== lm.id))
                  }
                  className="rounded-lg p-1.5 text-rose-400 hover:bg-zinc-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add New Landmark */}
          <div className="mt-3 space-y-2 rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="text-[11px] font-medium text-zinc-300">
              Add Landmark
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={lmName}
                onChange={(e) => setLmName(e.target.value)}
                placeholder="Name (e.g. Cedar Spring)"
                className="rounded-xl border border-zinc-800 bg-[#0c0f0d] px-2.5 py-1.5 text-xs text-white outline-none"
              />
              <select
                value={lmType}
                onChange={(e) => setLmType(e.target.value as LandmarkType)}
                className="rounded-xl border border-zinc-800 bg-[#0c0f0d] px-2.5 py-1.5 text-xs text-white outline-none"
              >
                <option value="trailhead">Trailhead</option>
                <option value="viewpoint">Viewpoint</option>
                <option value="water">Water</option>
                <option value="hazard">Hazard</option>
                <option value="camp">Camp</option>
              </select>
            </div>
            <input
              value={lmDesc}
              onChange={(e) => setLmDesc(e.target.value)}
              placeholder="Short note (optional)"
              className="w-full rounded-xl border border-zinc-800 bg-[#0c0f0d] px-2.5 py-1.5 text-xs text-white outline-none"
            />
            <input
              value={lmImg}
              onChange={(e) => setLmImg(e.target.value)}
              placeholder="Photo URL (optional)"
              className="w-full rounded-xl border border-zinc-800 bg-[#0c0f0d] px-2.5 py-1.5 text-xs text-white outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={lmLat}
                onChange={(e) => setLmLat(e.target.value)}
                placeholder="Lat"
                className="rounded-xl border border-zinc-800 bg-[#0c0f0d] px-2.5 py-1.5 font-mono text-[11px] text-white outline-none"
              />
              <input
                value={lmLng}
                onChange={(e) => setLmLng(e.target.value)}
                placeholder="Lng"
                className="rounded-xl border border-zinc-800 bg-[#0c0f0d] px-2.5 py-1.5 font-mono text-[11px] text-white outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleAddLandmark}
              className="flex w-full items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-[#0c0f0d] py-2 text-xs font-medium text-[#c6f135]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Landmark
            </button>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="w-full rounded-2xl bg-[#c6f135] py-3 text-sm font-semibold text-zinc-950 hover:bg-[#d4f75c]"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
