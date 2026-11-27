"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Download,
  ExternalLink,
  Gauge,
  Image as ImageIcon,
  MapPin,
  Mountain,
  Navigation,
  PlayCircle,
  Route,
  Send,
  ShieldAlert,
  Star,
  Sun,
  Tent,
  Truck,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import RoutePreviewMap from "@/components/RoutePreviewMap";
import { downloadGpxFile } from "@/lib/gpx";
import { LANDMARK_META } from "@/lib/landmarks";
import type {
  CommunityPhoto,
  Spot,
  SpotCategory,
  TrailComment,
  TrailCondition,
  TrailRating,
} from "@/lib/types";

interface SpotDrawerProps {
  spot: Spot | null;
  isBookmarked: boolean;
  isOfflineSaved: boolean;
  savingOffline: boolean;
  comments: TrailComment[];
  userPhotos: CommunityPhoto[];
  ratings: TrailRating[];
  onToggleBookmark: (spotId: string) => void;
  onToggleOffline: (spot: Spot) => void;
  onAddComment: (
    spotId: string,
    condition: TrailCondition,
    text: string
  ) => void;
  onAddUserPhoto: (
    spotId: string,
    url: string,
    landmarkId?: string,
    landmarkName?: string
  ) => void;
  onAddRating: (
    spotId: string,
    scenery: number,
    clarity: number,
    access: number
  ) => void;
  onStartTrail: (spot: Spot, initialStepId?: string) => void;
  onClose: () => void;
}

interface GalleryItem {
  url: string;
  title: string;
  subtitle?: string;
  addedBy?: string;
}

const CATEGORY_META: Record<
  SpotCategory,
  {
    label: string;
    heroGradient: string;
    pillClass: string;
    Icon: typeof Mountain;
  }
> = {
  hiking: {
    label: "Hiking Trail",
    heroGradient: "from-emerald-950 via-emerald-900/60 to-[#0c0f0d]",
    pillClass: "bg-[#c6f135]/15 text-[#c6f135] border-[#c6f135]/30",
    Icon: Mountain,
  },
  "4x4": {
    label: "4x4 Overland",
    heroGradient: "from-amber-950 via-stone-900/70 to-[#0c0f0d]",
    pillClass: "bg-amber-400/15 text-amber-300 border-amber-400/30",
    Icon: Truck,
  },
  camping: {
    label: "Wild Camping",
    heroGradient: "from-sky-950 via-slate-900/70 to-[#0c0f0d]",
    pillClass: "bg-sky-400/15 text-sky-300 border-sky-400/30",
    Icon: Tent,
  },
};

const CONDITION_BADGE: Record<TrailCondition, string> = {
  Clear: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Muddy: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Snow: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  Blocked: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

function ElevationChart({ profile }: { profile: number[] }) {
  const min = Math.min(...profile);
  const max = Math.max(...profile);
  const range = Math.max(1, max - min);
  const w = 320;
  const h = 64;

  const pts = profile.map((ele, idx) => {
    const x = (idx / (profile.length - 1)) * w;
    const y = h - 8 - ((ele - min) / range) * (h - 16);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const polyline = pts.join(" ");
  const area = `0,${h} ${polyline} ${w},${h}`;

  return (
    <div className="mt-4 rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-zinc-400">
        <span className="font-semibold uppercase tracking-wider">
          Elevation Profile
        </span>
        <span className="font-mono tabular-nums text-zinc-300">
          {min}m – {max}m
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-16 w-full overflow-visible"
        preserveAspectRatio="none"
      >
        <polygon points={area} fill="rgba(198, 241, 53, 0.14)" />
        <polyline
          points={polyline}
          fill="none"
          stroke="#c6f135"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function formatDurationMin(totalMin: number): string {
  const hrs = Math.floor(totalMin / 60);
  const mins = Math.round(totalMin % 60);
  if (hrs === 0) return `${mins}m`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function deriveSpotTelemetry(spot: Spot) {
  const defaultSpeed =
    spot.category === "4x4" ? 16 : spot.category === "camping" ? 4.2 : 3.6;
  const durationMin =
    spot.durationMin ??
    Math.max(
      15,
      Math.round(
        (spot.distanceKm / defaultSpeed) * 60 + spot.elevationGainM / 18
      )
    );
  const avgSpeedKmh =
    spot.avgSpeedKmh ??
    Math.round((spot.distanceKm / (durationMin / 60)) * 10) / 10;
  const maxSpeedKmh =
    spot.maxSpeedKmh ??
    Math.round(avgSpeedKmh * (spot.category === "4x4" ? 2.1 : 1.55) * 10) / 10;

  const bestSeason =
    spot.bestSeason ??
    (spot.elevationGainM > 500 || spot.category === "4x4"
      ? "May – Nov"
      : "Mar – Nov");
  const surface =
    spot.surface ??
    (spot.category === "4x4"
      ? "Rocky Dirt & Scree"
      : spot.category === "camping"
      ? "Alpine Meadow / Dirt"
      : "Singletrack & Limestone");

  return { durationMin, avgSpeedKmh, maxSpeedKmh, bestSeason, surface };
}

function buildGoogleMapsTrailUrl(spot: Spot): string {
  const coords =
    spot.coordinates.length >= 2 ? spot.coordinates : [spot.center];
  const travelmode = spot.category === "hiking" ? "walking" : "driving";

  if (coords.length === 1) {
    const [lng, lat] = coords[0];
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }

  const start = coords[0];
  const end = coords[coords.length - 1];
  const middle = coords.slice(1, -1);

  // Sample up to 8 intermediate waypoints so Google Maps traces the full trail.
  const maxWaypoints = 8;
  const sampled: [number, number][] = [];
  if (middle.length <= maxWaypoints) {
    sampled.push(...middle);
  } else {
    for (let i = 0; i < maxWaypoints; i++) {
      const idx = Math.floor((i * middle.length) / maxWaypoints);
      sampled.push(middle[idx]);
    }
  }

  const fmt = ([lng, lat]: [number, number]) => `${lat},${lng}`;
  const params = new URLSearchParams({
    api: "1",
    origin: fmt(start),
    destination: fmt(end),
    travelmode,
  });
  if (sampled.length > 0) {
    params.set("waypoints", sampled.map(fmt).join("|"));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function SpotDrawer({
  spot,
  isBookmarked,
  isOfflineSaved,
  savingOffline,
  comments,
  userPhotos,
  ratings,
  onToggleBookmark,
  onToggleOffline,
  onAddComment,
  onAddUserPhoto,
  onAddRating,
  onStartTrail,
  onClose,
}: SpotDrawerProps) {
  const [condition, setCondition] = useState<TrailCondition>("Clear");
  const [commentText, setCommentText] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);
  const [ratingFormOpen, setRatingFormOpen] = useState(false);
  const [rScenery, setRScenery] = useState(5);
  const [rClarity, setRClarity] = useState(4);
  const [rAccess, setRAccess] = useState(4);
  const [lightboxItems, setLightboxItems] = useState<GalleryItem[] | null>(
    null
  );
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const albumItems: GalleryItem[] = useMemo(() => {
    if (!spot) return [];
    const baseUrls =
      spot.photos && spot.photos.length > 0
        ? spot.photos
        : spot.imageUrl
        ? [spot.imageUrl]
        : [];
    const curated: GalleryItem[] = baseUrls.map((url, idx) => ({
      url,
      title: spot.name,
      subtitle: `Photo ${idx + 1} · ${spot.region}`,
    }));
    const seen = new Set(baseUrls);
    const landmarkPics: GalleryItem[] = (spot.landmarks ?? [])
      .filter((lm) => Boolean(lm.imageUrl) && !seen.has(lm.imageUrl!))
      .map((lm) => {
        seen.add(lm.imageUrl!);
        return {
          url: lm.imageUrl!,
          title: lm.name,
          subtitle: `${LANDMARK_META[lm.type].label}${
            lm.description ? ` · ${lm.description}` : ""
          }`,
        };
      });
    const community: GalleryItem[] = userPhotos.map((p) => ({
      url: p.url,
      title: p.landmarkName ? `${spot.name} · ${p.landmarkName}` : spot.name,
      subtitle: `Added by ${p.addedBy}`,
      addedBy: p.addedBy,
    }));
    return [...curated, ...landmarkPics, ...community];
  }, [spot, userPhotos]);

  if (!spot) return null;

  const { label, heroGradient, pillClass, Icon } = CATEGORY_META[spot.category];
  const [lng, lat] = spot.center;
  const gmapsUrl = buildGoogleMapsTrailUrl(spot);
  const telemetry = deriveSpotTelemetry(spot);

  function handleCarouselScroll() {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    setHeroIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  function openLightbox(items: GalleryItem[], index: number) {
    if (items.length === 0) return;
    setLightboxItems(items);
    setLightboxIndex(index);
  }

  function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!spot || !commentText.trim()) return;
    onAddComment(spot.id, condition, commentText.trim());
    setCommentText("");
  }

  function handleFilePhoto(
    e: React.ChangeEvent<HTMLInputElement>,
    landmarkId?: string,
    landmarkName?: string
  ) {
    const file = e.target.files?.[0];
    if (!file || !spot) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onAddUserPhoto(spot.id, reader.result, landmarkId, landmarkName);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  const ratingStats = (() => {
    if (ratings.length === 0) {
      return { overall: 4.6, scenery: 4.8, clarity: 4.5, access: 4.4, count: 0 };
    }
    const avg = (fn: (r: TrailRating) => number) =>
      Math.round(
        (ratings.reduce((acc, r) => acc + fn(r), 0) / ratings.length) * 10
      ) / 10;
    const scenery = avg((r) => r.scenery);
    const clarity = avg((r) => r.clarity);
    const access = avg((r) => r.access);
    const overall = Math.round(((scenery + clarity + access) / 3) * 10) / 10;
    return { overall, scenery, clarity, access, count: ratings.length };
  })();

  return (
    <div className="fixed inset-0 z-30 mx-auto flex h-[100dvh] w-full max-w-md flex-col bg-[#0c0f0d] sm:border-x sm:border-zinc-900">
      {/* Swipeable Hero Photo Album */}
      <div
        className={`relative h-60 shrink-0 bg-gradient-to-b ${heroGradient}`}
      >
        {albumItems.length > 0 && (
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto"
          >
            {albumItems.map((item, idx) => (
              <button
                key={`${item.url}-${idx}`}
                type="button"
                onClick={() => openLightbox(albumItems, idx)}
                className="relative h-full w-full shrink-0 snap-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={`${spot.name} ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {item.addedBy && (
                  <span className="absolute left-4 bottom-16 rounded-full border border-white/20 bg-black/70 px-2.5 py-0.5 text-[10px] font-medium text-[#c6f135] backdrop-blur-md">
                    Added by {item.addedBy}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0c0f0d] via-[#0c0f0d]/35 to-black/35" />

        {/* Top Floating Bar */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <button
            onClick={onClose}
            aria-label="Back"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-md hover:bg-black/75"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md ${pillClass}`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </span>
            <button
              onClick={() => onToggleBookmark(spot.id)}
              aria-label="Bookmark spot"
              className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition ${
                isBookmarked
                  ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                  : "border-white/15 bg-black/50 text-white hover:bg-black/75"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Bottom Title + Album Counter */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              {spot.name}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-200">
              {spot.region}, Lebanon · {spot.difficulty}
              {spot.igHandle ? ` · ${spot.igHandle}` : ""}
            </p>
          </div>

          {albumItems.length > 0 && (
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
              <label
                title="Add photo to trail"
                className="flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-[#c6f135] backdrop-blur-md"
              >
                <Camera className="h-3 w-3" />
                Add
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFilePhoto(e)}
                  className="hidden"
                />
              </label>
              {albumItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => openLightbox(albumItems, heroIndex)}
                  className="flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 font-mono text-[11px] tabular-nums text-white backdrop-blur-md"
                >
                  <ImageIcon className="h-3 w-3 text-[#c6f135]" />
                  {heroIndex + 1}/{albumItems.length}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* 6-Tile Telemetry Grid */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="flex items-center gap-1 text-[11px] text-zinc-400">
              <Route className="h-3 w-3 text-[#c6f135]" />
              Distance
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
              {spot.distanceKm} km
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="flex items-center gap-1 text-[11px] text-zinc-400">
              <Clock className="h-3 w-3 text-[#c6f135]" />
              Duration
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
              {formatDurationMin(telemetry.durationMin)}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="flex items-center gap-1 text-[11px] text-zinc-400">
              <Mountain className="h-3 w-3 text-[#c6f135]" />
              Elevation
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
              +{spot.elevationGainM} m
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="flex items-center gap-1 text-[11px] text-zinc-400">
              <Gauge className="h-3 w-3 text-[#c6f135]" />
              Avg Speed
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
              {telemetry.avgSpeedKmh} km/h
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="flex items-center gap-1 text-[11px] text-zinc-400">
              <Zap className="h-3 w-3 text-[#c6f135]" />
              Max Speed
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
              {telemetry.maxSpeedKmh} km/h
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="flex items-center gap-1 text-[11px] text-zinc-400">
              <Compass className="h-3 w-3 text-[#c6f135]" />
              Start Pin
            </div>
            <div className="mt-1 font-mono text-[11px] font-medium tabular-nums text-zinc-200">
              {lat.toFixed(2)}, {lng.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Season & Surface Pills */}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-[#141815] px-3 py-1 text-[11px] text-zinc-300">
            <Sun className="h-3 w-3 text-[#c6f135]" />
            Best: {telemetry.bestSeason}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-[#141815] px-3 py-1 text-[11px] text-zinc-300">
            <MapPin className="h-3 w-3 text-[#c6f135]" />
            {telemetry.surface}
          </span>
        </div>

        {/* Overview + IG Link */}
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Route Overview
            </h3>
            {spot.igPostUrl && (
              <a
                href={spot.igPostUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#c6f135] hover:underline"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                Watch Reel
              </a>
            )}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
            {spot.description}
          </p>
        </div>

        {spot.clearanceNote && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{spot.clearanceNote}</span>
          </div>
        )}

        {/* Mini Route Map Preview */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Track Map Preview
            </h3>
            <button
              onClick={() => onStartTrail(spot)}
              className="text-[11px] font-medium text-[#c6f135] hover:underline"
            >
              Open Full Map →
            </button>
          </div>
          <RoutePreviewMap spot={spot} />
        </div>

        {/* Save Offline Banner Button */}
        <button
          type="button"
          disabled={savingOffline}
          onClick={() => onToggleOffline(spot)}
          className={`mt-3 flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-medium transition ${
            isOfflineSaved
              ? "border-[#c6f135]/40 bg-[#c6f135]/10 text-[#c6f135]"
              : "border-zinc-800 bg-[#141815] text-zinc-200 hover:bg-zinc-800"
          }`}
        >
          <span className="flex items-center gap-2">
            {isOfflineSaved ? (
              <Check className="h-4 w-4" />
            ) : (
              <WifiOff className="h-4 w-4 text-[#c6f135]" />
            )}
            {savingOffline
              ? "Downloading route & map tiles..."
              : isOfflineSaved
              ? "Saved for Offline Use"
              : "Save Trail & Map Offline"}
          </span>
          <span className="text-[11px] text-zinc-400">
            {isOfflineSaved ? "Remove" : "No Signal Ready"}
          </span>
        </button>

        {spot.elevationProfile && spot.elevationProfile.length >= 2 ? (
          <ElevationChart profile={spot.elevationProfile} />
        ) : (
          <div className="mt-4 rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="font-semibold uppercase tracking-wider">
                Elevation Profile
              </span>
              <span>No elevation data</span>
            </div>
          </div>
        )}

        {/* Landmarks with Photo Thumbnails & Waypoint Icons */}
        {spot.landmarks && spot.landmarks.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Landmarks &amp; Waypoints ({spot.landmarks.length})
              </h3>
              <button
                type="button"
                onClick={() => onStartTrail(spot, spot.landmarks?.[0]?.id)}
                className="text-[11px] font-medium text-[#c6f135] hover:underline"
              >
                Tour Slideshow →
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {spot.landmarks.map((lm) => {
                const meta = LANDMARK_META[lm.type];
                const LmIcon = meta.Icon;
                const lmUserPhotos = userPhotos.filter(
                  (p) => p.landmarkId === lm.id
                );
                const landmarkGallery: GalleryItem[] = [
                  ...(lm.imageUrl
                    ? [
                        {
                          url: lm.imageUrl,
                          title: lm.name,
                          subtitle: `${meta.label}${
                            lm.description ? ` · ${lm.description}` : ""
                          }`,
                        },
                      ]
                    : []),
                  ...lmUserPhotos.map((p) => ({
                    url: p.url,
                    title: lm.name,
                    subtitle: `Added by ${p.addedBy}`,
                    addedBy: p.addedBy,
                  })),
                ];

                return (
                  <div
                    key={lm.id}
                    className="flex w-full items-center gap-2.5 rounded-2xl border border-zinc-800/80 bg-[#141815] p-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (landmarkGallery.length > 0) {
                          openLightbox(landmarkGallery, 0);
                        } else {
                          onStartTrail(spot, lm.id);
                        }
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {landmarkGallery[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={landmarkGallery[0].url}
                          alt={lm.name}
                          className="h-12 w-12 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900">
                          <LmIcon
                            className="h-5 w-5"
                            style={{ color: meta.color }}
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <LmIcon
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: meta.color }}
                          />
                          <span className="truncate text-xs font-semibold text-zinc-100">
                            {lm.name}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-zinc-400">
                          <span style={{ color: meta.color }}>
                            {meta.label}
                          </span>
                          {lmUserPhotos.length > 0
                            ? ` · +${lmUserPhotos.length} user photo`
                            : lm.description
                            ? ` · ${lm.description}`
                            : ""}
                        </div>
                      </div>
                    </button>

                    <label
                      title="Add photo to checkpoint"
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-zinc-800 bg-[#0c0f0d] text-zinc-300 hover:text-[#c6f135]"
                    >
                      <Camera className="h-4 w-4" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFilePhoto(e, lm.id, lm.name)}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => onStartTrail(spot, lm.id)}
                      title="Jump to landmark in trail slideshow"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-[#0c0f0d] text-[#c6f135] hover:bg-zinc-800"
                    >
                      <MapPin className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Multi-Criteria Trail Rating */}
        <div className="mt-5 border-t border-zinc-800/80 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Trail Ratings
            </h3>
            <button
              type="button"
              onClick={() => setRatingFormOpen((v) => !v)}
              className="text-xs font-medium text-[#c6f135] hover:underline"
            >
              {ratingFormOpen ? "Cancel" : "Rate Trail"}
            </button>
          </div>

          <div className="mt-2.5 rounded-2xl border border-zinc-800/80 bg-[#141815] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold tabular-nums text-white">
                  {ratingStats.overall}
                </span>
                <span className="flex items-center gap-0.5 text-xs text-[#c6f135]">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  Overall
                </span>
              </div>
              <span className="text-[11px] text-zinc-400">
                {ratingStats.count === 0
                  ? "Baseline score"
                  : `${ratingStats.count} rating${ratingStats.count > 1 ? "s" : ""}`}
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {(
                [
                  { label: "Scenery", val: ratingStats.scenery },
                  { label: "Trail Clarity", val: ratingStats.clarity },
                  { label: "Road / Access", val: ratingStats.access },
                ] as const
              ).map(({ label: lbl, val }) => (
                <div key={lbl} className="flex items-center gap-2 text-xs">
                  <span className="w-24 text-zinc-400">{lbl}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-[#c6f135]"
                      style={{ width: `${(val / 5) * 100}%` }}
                    />
                  </div>
                  <span className="w-7 text-right font-mono text-[11px] tabular-nums text-zinc-200">
                    {val}
                  </span>
                </div>
              ))}
            </div>

            {ratingFormOpen && (
              <div className="mt-3 space-y-2.5 border-t border-zinc-800 pt-3">
                {(
                  [
                    { label: "Scenery", value: rScenery, set: setRScenery },
                    { label: "Trail Clarity", value: rClarity, set: setRClarity },
                    { label: "Road / Access", value: rAccess, set: setRAccess },
                  ] as const
                ).map(({ label: lbl, value, set }) => (
                  <div
                    key={lbl}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-zinc-300">{lbl}</span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => set(star)}
                          className="p-0.5"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              star <= value
                                ? "fill-[#c6f135] text-[#c6f135]"
                                : "text-zinc-600"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onAddRating(spot.id, rScenery, rClarity, rAccess);
                    setRatingFormOpen(false);
                  }}
                  className="w-full rounded-xl bg-[#c6f135] py-2 text-xs font-semibold text-zinc-950"
                >
                  Submit Rating
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Trail Conditions & Comments */}
        <div className="mt-5 border-t border-zinc-800/80 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Trail Conditions &amp; Notes ({comments.length})
          </h3>

          <form onSubmit={handlePostComment} className="mt-2.5 space-y-2">
            <div className="flex gap-1.5">
              {(["Clear", "Muddy", "Snow", "Blocked"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCondition(c)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                    condition === c
                      ? CONDITION_BADGE[c]
                      : "border-zinc-800 bg-[#141815] text-zinc-400"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share trail condition, water, snow..."
                className="flex-1 rounded-xl border border-zinc-800 bg-[#141815] px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#c6f135]/60"
              />
              <button
                type="submit"
                className="flex items-center justify-center rounded-xl bg-zinc-800 px-3 text-white hover:bg-zinc-700"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          {comments.length > 0 && (
            <div className="mt-3 space-y-2">
              {comments.map((cm) => (
                <div
                  key={cm.id}
                  className="rounded-xl border border-zinc-800/70 bg-[#141815] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-200">
                      {cm.author}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${CONDITION_BADGE[cm.condition]}`}
                    >
                      {cm.condition}
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-400">{cm.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom CTA */}
      <div className="flex gap-2 border-t border-zinc-800/80 bg-[#0c0f0d] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          onClick={() => onStartTrail(spot)}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#c6f135] px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-[#d4f75c] active:scale-[0.98]"
        >
          <Navigation className="h-4 w-4" />
          Walk Trail
        </button>
        <button
          onClick={() => downloadGpxFile(spot.name, spot.coordinates)}
          title="Download GPX"
          className="flex items-center justify-center gap-1.5 rounded-2xl border border-zinc-800 bg-[#141815] px-3.5 py-3 text-sm font-medium text-zinc-100 hover:bg-zinc-800"
        >
          <Download className="h-4 w-4" />
          GPX
        </button>
        <a
          href={gmapsUrl}
          target="_blank"
          rel="noreferrer"
          title="Open in Google Maps"
          className="flex items-center justify-center rounded-2xl border border-zinc-800 bg-[#141815] px-3.5 py-3 text-zinc-100 hover:bg-zinc-800"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {lightboxItems && lightboxItems[lightboxIndex] && (
        <div className="fixed inset-0 z-50 mx-auto flex h-[100dvh] w-full max-w-md flex-col justify-between bg-black/95 p-4 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs tabular-nums text-zinc-400">
              {lightboxIndex + 1} / {lightboxItems.length}
            </span>
            <button
              onClick={() => setLightboxItems(null)}
              aria-label="Close photo"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden py-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxItems[lightboxIndex].url}
              alt={lightboxItems[lightboxIndex].title}
              className="max-h-full w-full rounded-2xl object-contain"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pb-[env(safe-area-inset-bottom)]">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">
                {lightboxItems[lightboxIndex].title}
              </div>
              {lightboxItems[lightboxIndex].subtitle && (
                <div className="truncate text-xs text-zinc-400">
                  {lightboxItems[lightboxIndex].subtitle}
                </div>
              )}
            </div>

            {lightboxItems.length > 1 && (
              <div className="flex shrink-0 gap-2">
                <button
                  onClick={() =>
                    setLightboxIndex((i) =>
                      i === 0 ? lightboxItems.length - 1 : i - 1
                    )
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() =>
                    setLightboxIndex((i) => (i + 1) % lightboxItems.length)
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
