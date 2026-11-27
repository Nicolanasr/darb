"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Layers,
  Map as MapIcon,
  Mountain,
  Navigation,
  Radio,
  Search,
  Send,
  Shield,
  Tent,
  Truck,
  User as UserIcon,
  X,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import AuthModal from "@/components/AuthModal";
import DarbMap from "@/components/DarbMap";
import EditTrailModal from "@/components/EditTrailModal";
import ExploreView, { type ExploreFilter } from "@/components/ExploreView";
import FilterSheet, {
  EMPTY_FILTERS,
  type ExploreFilterState,
} from "@/components/FilterSheet";
import RecordView from "@/components/RecordView";
import SpotDrawer from "@/components/SpotDrawer";
import UploadGpxModal from "@/components/UploadGpxModal";
import { SEEDED_SPOTS } from "@/data/spots";
import {
  distanceRemainingKm,
  distanceToTrackMeters,
  haversineKm,
  totalDistanceKm,
} from "@/lib/gpx";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  getOfflineSpotIds,
  getOfflineSpots,
  removeSpotOffline,
  saveSpotOffline,
} from "@/lib/offline";
import type {
  CommunityPhoto,
  Landmark,
  MapLayer,
  Spot,
  TrailComment,
  TrailCondition,
  TrailRating,
} from "@/lib/types";

type TabId = "explore" | "map" | "record" | "account";
type UserRole = "admin" | "explorer";

interface TrailSlideStep {
  id: string;
  title: string;
  badge: string;
  description?: string;
  imageUrl?: string;
  coordinates: [number, number];
}

const LAYER_ORDER: MapLayer[] = ["topo", "satellite", "street"];
const LAYER_LABELS: Record<MapLayer, string> = {
  topo: "Topo",
  satellite: "Sat",
  street: "Street",
};

const BOOKMARKS_STORAGE_KEY = "darb_bookmarks_v1";
const COMMENTS_STORAGE_KEY = "darb_comments_v1";
const LANDMARK_NOTES_KEY = "darb_landmark_notes_v1";
const USER_PHOTOS_KEY = "darb_user_photos_v1";
const TRAIL_RATINGS_KEY = "darb_trail_ratings_v1";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("explore");
  const [role, setRole] = useState<UserRole>("admin");
  const [spots, setSpots] = useState<Spot[]>(SEEDED_SPOTS);
  const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);
  const [mapPreviewSpot, setMapPreviewSpot] = useState<Spot | null>(null);
  const [mapTypeOpen, setMapTypeOpen] = useState(false);
  const [editingSpot, setEditingSpot] = useState<Spot | null>(null);
  const [walkingSpot, setWalkingSpot] = useState<Spot | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [landmarkNoteText, setLandmarkNoteText] = useState("");
  const [landmarkNotes, setLandmarkNotes] = useState<Record<string, string[]>>(
    {}
  );

  const [category, setCategory] = useState<ExploreFilter>("all");
  const [filters, setFilters] = useState<ExploreFilterState>(EMPTY_FILTERS);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mapLayer, setMapLayer] = useState<MapLayer>("topo");

  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [offlineIds, setOfflineIds] = useState<Set<string>>(() => new Set());
  const [savingOffline, setSavingOffline] = useState(false);
  const [commentsBySpot, setCommentsBySpot] = useState<
    Record<string, TrailComment[]>
  >({});
  const [userPhotosBySpot, setUserPhotosBySpot] = useState<
    Record<string, CommunityPhoto[]>
  >({});
  const [ratingsBySpot, setRatingsBySpot] = useState<
    Record<string, TrailRating[]>
  >({});

  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingRecordedTrack, setPendingRecordedTrack] = useState<
    [number, number][] | null
  >(null);

  const [userPosition, setUserPosition] = useState<[number, number] | null>(
    null
  );
  const [flyToUserTick, setFlyToUserTick] = useState(0);
  const [recording, setRecording] = useState(false);
  const [simulatingGps, setSimulatingGps] = useState(false);
  const [recordedTrack, setRecordedTrack] = useState<[number, number][]>([]);
  const [recordedCheckpoints, setRecordedCheckpoints] = useState<Landmark[]>(
    []
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const recordingRef = useRef(recording);

  useEffect(() => {
    recordingRef.current = recording;
  }, [recording]);

  useEffect(() => {
    // Hydrate localStorage after mount so SSR and initial client HTML match.
    queueMicrotask(() => {
      try {
        const rawBm = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
        if (rawBm) setBookmarkedIds(new Set(JSON.parse(rawBm) as string[]));
        const rawCm = localStorage.getItem(COMMENTS_STORAGE_KEY);
        if (rawCm) {
          setCommentsBySpot(
            JSON.parse(rawCm) as Record<string, TrailComment[]>
          );
        }
        const rawLm = localStorage.getItem(LANDMARK_NOTES_KEY);
        if (rawLm) {
          setLandmarkNotes(JSON.parse(rawLm) as Record<string, string[]>);
        }
        const rawPh = localStorage.getItem(USER_PHOTOS_KEY);
        if (rawPh) {
          setUserPhotosBySpot(
            JSON.parse(rawPh) as Record<string, CommunityPhoto[]>
          );
        }
        const rawRt = localStorage.getItem(TRAIL_RATINGS_KEY);
        if (rawRt) {
          setRatingsBySpot(JSON.parse(rawRt) as Record<string, TrailRating[]>);
        }
        const savedOffline = getOfflineSpots();
        if (savedOffline.length > 0) {
          setOfflineIds(getOfflineSpotIds());
          setSpots((prev) => {
            const existingIds = new Set(prev.map((s) => s.id));
            const missing = savedOffline.filter((s) => !existingIds.has(s.id));
            return missing.length > 0 ? [...missing, ...prev] : prev;
          });
        }
      } catch {
        // ignore storage errors
      }
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const supabase = getSupabase();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    supabase
      .from("spots")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const remote: Spot[] = data.map((row) => ({
          id: row.id,
          name: row.name,
          region: row.region,
          category: row.category,
          difficulty: row.difficulty,
          distanceKm: Number(row.distance_km),
          elevationGainM: row.elevation_gain_m,
          clearanceNote: row.clearance_note ?? undefined,
          description: row.description,
          imageUrl: row.image_url ?? undefined,
          igHandle: row.ig_handle ?? undefined,
          igPostUrl: row.ig_post_url ?? undefined,
          elevationProfile: row.elevation_profile ?? undefined,
          landmarks: row.landmarks ?? undefined,
          center: row.center,
          coordinates: row.coordinates,
          isUserUploaded: true,
          createdBy: row.created_by ?? undefined,
        }));
        setSpots([...remote, ...SEEDED_SPOTS]);
      });

    supabase
      .from("spot_comments")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const grouped: Record<string, TrailComment[]> = {};
        for (const row of data) {
          const item: TrailComment = {
            id: row.id,
            spotId: row.spot_id,
            author: row.author,
            condition: row.condition,
            text: row.text,
            createdAt: row.created_at,
          };
          grouped[item.spotId] = [...(grouped[item.spotId] ?? []), item];
        }
        setCommentsBySpot((prev) => ({ ...prev, ...grouped }));
      });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [recording]);

  // Simulated GPS stepper for testing from desk
  useEffect(() => {
    if (!simulatingGps) return;
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      setUserPosition((prev) => {
        const base = prev ?? [35.9242, 34.2055];
        const next: [number, number] = [
          base[0] + 0.00055,
          base[1] + (step % 3 === 0 ? 0.00025 : 0.0004),
        ];
        if (recordingRef.current) {
          setRecordedTrack((t) => [...t, next]);
        }
        return next;
      });
    }, 1200);
    return () => clearInterval(timer);
  }, [simulatingGps]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const availableRegions = useMemo(
    () => Array.from(new Set(spots.map((s) => s.region))).sort(),
    [spots]
  );

  const activeFilterCount =
    filters.categories.length +
    filters.difficulties.length +
    filters.lengths.length +
    filters.regions.length;

  const filteredSpots = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = spots.filter((s) => {
      if (category === "saved" && !bookmarkedIds.has(s.id)) return false;
      if (category === "offline" && !offlineIds.has(s.id)) return false;
      if (
        category !== "all" &&
        category !== "nearby" &&
        category !== "saved" &&
        category !== "offline" &&
        s.category !== category
      ) {
        return false;
      }
      if (
        filters.categories.length > 0 &&
        !filters.categories.includes(s.category)
      ) {
        return false;
      }
      if (
        filters.difficulties.length > 0 &&
        !filters.difficulties.includes(s.difficulty)
      ) {
        return false;
      }
      if (filters.lengths.length > 0) {
        const matchesLength = filters.lengths.some((bucket) => {
          if (bucket === "short") return s.distanceKm < 5;
          if (bucket === "medium")
            return s.distanceKm >= 5 && s.distanceKm <= 10;
          return s.distanceKm > 10;
        });
        if (!matchesLength) return false;
      }
      if (filters.regions.length > 0 && !filters.regions.includes(s.region)) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.region.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });

    if (category === "nearby" && userPosition) {
      return [...list].sort(
        (a, b) =>
          haversineKm(userPosition, a.center) -
          haversineKm(userPosition, b.center)
      );
    }

    return list;
  }, [spots, category, filters, bookmarkedIds, offlineIds, query, userPosition]);

  const recordedDistanceKm = useMemo(
    () => totalDistanceKm(recordedTrack),
    [recordedTrack]
  );

  const walkTelemetry = useMemo(() => {
    if (!walkingSpot || !userPosition) return null;
    const offTrackMeters = distanceToTrackMeters(
      userPosition,
      walkingSpot.coordinates
    );
    const remainingKm = distanceRemainingKm(
      userPosition,
      walkingSpot.coordinates
    );
    return {
      offTrackMeters,
      isOffTrail: offTrackMeters > 100,
      remainingKm,
    };
  }, [walkingSpot, userPosition]);

  // Build slideshow steps (Start -> Landmarks -> End) for the active walking trail
  const trailSteps: TrailSlideStep[] = useMemo(() => {
    if (!walkingSpot) return [];
    const steps: TrailSlideStep[] = [];
    if (walkingSpot.coordinates.length >= 1) {
      steps.push({
        id: `${walkingSpot.id}-start`,
        title: "Trail Start",
        badge: "START",
        description: `Begin ${walkingSpot.name} (${walkingSpot.distanceKm} km)`,
        imageUrl: walkingSpot.imageUrl,
        coordinates: walkingSpot.coordinates[0],
      });
    }
    for (const lm of walkingSpot.landmarks ?? []) {
      steps.push({
        id: lm.id,
        title: lm.name,
        badge: lm.type.toUpperCase(),
        description: lm.description,
        imageUrl: lm.imageUrl,
        coordinates: lm.coordinates,
      });
    }
    if (walkingSpot.coordinates.length >= 2) {
      steps.push({
        id: `${walkingSpot.id}-end`,
        title: "Trail Finish",
        badge: "END",
        description: `Completed ${walkingSpot.name}`,
        coordinates:
          walkingSpot.coordinates[walkingSpot.coordinates.length - 1],
      });
    }
    return steps;
  }, [walkingSpot]);

  const currentStep = trailSteps[slideIndex] ?? null;

  function startGpsWatch() {
    if (simulatingGps || !navigator.geolocation) return;
    if (watchIdRef.current !== null) return;
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const pt: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        setUserPosition(pt);
        if (recordingRef.current) {
          setRecordedTrack((prev) => {
            const last = prev[prev.length - 1];
            if (last && last[0] === pt[0] && last[1] === pt[1]) return prev;
            return [...prev, pt];
          });
        }
      },
      (err) => setGpsError(err.message),
      { enableHighAccuracy: true, maximumAge: 2000 }
    );
  }

  function handleLocateMe() {
    if (simulatingGps) {
      setUserPosition((prev) => prev ?? [35.9242, 34.2055]);
      setFlyToUserTick((t) => t + 1);
      return;
    }
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported in this browser.");
      return;
    }
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPosition([pos.coords.longitude, pos.coords.latitude]);
        setFlyToUserTick((t) => t + 1);
      },
      (err) => setGpsError(err.message),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleToggleSimulateGps() {
    setSimulatingGps((prev) => {
      const next = !prev;
      if (next) {
        setGpsError(null);
        setUserPosition((p) => p ?? [35.9242, 34.2055]);
        setFlyToUserTick((t) => t + 1);
      }
      return next;
    });
  }

  function toggleRecording() {
    if (recording) {
      if (watchIdRef.current !== null && !walkingSpot) {
        navigator.geolocation?.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setRecording(false);
      if (recordedTrack.length >= 2) {
        setPendingRecordedTrack(recordedTrack);
        setUploadOpen(true);
      }
      return;
    }

    setGpsError(null);
    const seedTrack = userPosition ? [userPosition] : [];
    setRecordedTrack(seedTrack);
    setRecordedCheckpoints([]);
    setElapsedSeconds(0);
    setRecording(true);
    if (!simulatingGps) {
      startGpsWatch();
    }
  }

  function handleStartTrail(spot: Spot, initialStepId?: string) {
    setSelectedSpot(null);
    setMapPreviewSpot(null);
    setWalkingSpot(spot);
    if (initialStepId && spot.landmarks) {
      const lmIdx = spot.landmarks.findIndex((l) => l.id === initialStepId);
      setSlideIndex(lmIdx >= 0 ? lmIdx + 1 : 0);
    } else {
      setSlideIndex(0);
    }
    setActiveTab("map");
    setGpsError(null);
    startGpsWatch();
  }

  function handleStopWalking() {
    setWalkingSpot(null);
    setSlideIndex(0);
    if (!recording && watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }

  function handleAddLandmarkNote(e: React.FormEvent) {
    e.preventDefault();
    if (!currentStep || !landmarkNoteText.trim()) return;
    const next = {
      ...landmarkNotes,
      [currentStep.id]: [
        landmarkNoteText.trim(),
        ...(landmarkNotes[currentStep.id] ?? []),
      ],
    };
    setLandmarkNotes(next);
    setLandmarkNoteText("");
    try {
      localStorage.setItem(LANDMARK_NOTES_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }

  async function handleToggleOffline(spot: Spot) {
    if (offlineIds.has(spot.id)) {
      removeSpotOffline(spot.id);
      setOfflineIds(getOfflineSpotIds());
      return;
    }
    setSavingOffline(true);
    try {
      await saveSpotOffline(spot);
      setOfflineIds(getOfflineSpotIds());
    } finally {
      setSavingOffline(false);
    }
  }

  async function handleToggleBookmark(spotId: string) {
    const next = new Set(bookmarkedIds);
    const adding = !next.has(spotId);
    if (adding) next.add(spotId);
    else next.delete(spotId);
    setBookmarkedIds(next);
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // ignore quota errors
    }

    const supabase = getSupabase();
    if (supabase && user) {
      if (adding) {
        await supabase
          .from("bookmarks")
          .upsert({ user_id: user.id, spot_id: spotId });
      } else {
        await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", user.id)
          .eq("spot_id", spotId);
      }
    }
  }

  async function handleAddComment(
    spotId: string,
    condition: TrailCondition,
    text: string
  ) {
    const newComment: TrailComment = {
      id: `cm-${Date.now()}`,
      spotId,
      author: user?.email?.split("@")[0] || "Hiker",
      condition,
      text,
      createdAt: new Date().toISOString(),
    };

    const updated = {
      ...commentsBySpot,
      [spotId]: [newComment, ...(commentsBySpot[spotId] ?? [])],
    };
    setCommentsBySpot(updated);
    try {
      localStorage.setItem(COMMENTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore quota errors
    }

    const supabase = getSupabase();
    if (supabase && user) {
      await supabase.from("spot_comments").insert({
        spot_id: spotId,
        user_id: user.id,
        author: newComment.author,
        condition,
        text,
      });
    }
  }

  function handleAddUserPhoto(
    spotId: string,
    url: string,
    landmarkId?: string,
    landmarkName?: string
  ) {
    const addedBy = user?.email?.split("@")[0] || "Guest";
    const entry: CommunityPhoto = {
      id: `ph-${Date.now()}`,
      spotId,
      landmarkId,
      landmarkName,
      url,
      addedBy,
      createdAt: new Date().toISOString(),
    };
    const next = {
      ...userPhotosBySpot,
      [spotId]: [...(userPhotosBySpot[spotId] ?? []), entry],
    };
    setUserPhotosBySpot(next);
    try {
      localStorage.setItem(USER_PHOTOS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }

  function handleAddRating(
    spotId: string,
    scenery: number,
    clarity: number,
    access: number
  ) {
    const entry: TrailRating = {
      id: `rt-${Date.now()}`,
      spotId,
      author: user?.email?.split("@")[0] || "Guest",
      scenery,
      clarity,
      access,
      createdAt: new Date().toISOString(),
    };
    const next = {
      ...ratingsBySpot,
      [spotId]: [entry, ...(ratingsBySpot[spotId] ?? [])],
    };
    setRatingsBySpot(next);
    try {
      localStorage.setItem(TRAIL_RATINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }

  function handleUpdateSpot(updated: Spot) {
    setSpots((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    if (selectedSpot?.id === updated.id) setSelectedSpot(updated);
    if (walkingSpot?.id === updated.id) setWalkingSpot(updated);
  }

  async function handleDeleteSpot(spotId: string) {
    setSpots((prev) => prev.filter((s) => s.id !== spotId));
    if (selectedSpot?.id === spotId) setSelectedSpot(null);
    if (walkingSpot?.id === spotId) setWalkingSpot(null);
    const supabase = getSupabase();
    if (supabase && user) {
      await supabase.from("spots").delete().eq("id", spotId);
    }
  }

  function cycleMapLayer() {
    const idx = LAYER_ORDER.indexOf(mapLayer);
    setMapLayer(LAYER_ORDER[(idx + 1) % LAYER_ORDER.length]);
  }

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-[#090b0a] sm:border-x sm:border-zinc-900">
      {/* Main Tab Content */}
      <div className="relative flex-1 overflow-hidden">
        {activeTab === "explore" && (
          <ExploreView
            spots={filteredSpots}
            category={category}
            onCategoryChange={setCategory}
            bookmarkedIds={bookmarkedIds}
            offlineIds={offlineIds}
            userPosition={userPosition}
            onRequestLocation={handleLocateMe}
            query={query}
            onQueryChange={setQuery}
            activeFilterCount={activeFilterCount}
            canManage={role === "admin"}
            onOpenFilters={() => setFilterSheetOpen(true)}
            onSelectSpot={(spot) => setSelectedSpot(spot)}
            onEditSpot={(spot) => setEditingSpot(spot)}
            onDeleteSpot={handleDeleteSpot}
            onOpenMap={() => setActiveTab("map")}
          />
        )}

        {activeTab === "map" && (
          <div className="relative h-full w-full">
            <DarbMap
              spots={filteredSpots}
              selectedSpot={selectedSpot ?? mapPreviewSpot}
              walkingSpot={walkingSpot}
              onSelectSpot={(spot) => {
                if (walkingSpot) return;
                setMapPreviewSpot(spot);
              }}
              focusedCoords={currentStep?.coordinates ?? null}
              onSelectLandmark={(lmId) => {
                const idx = trailSteps.findIndex((st) => st.id === lmId);
                if (idx >= 0) setSlideIndex(idx);
              }}
              mapLayer={mapLayer}
              userPosition={userPosition}
              recordedTrack={recordedTrack}
              flyToUserTick={flyToUserTick}
            />

            {/* Walk Trail Navigation HUD */}
            {walkingSpot ? (
              <div className="absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3">
                <div className="rounded-2xl border border-[#c6f135]/40 bg-[#090b0a]/95 p-3 shadow-2xl backdrop-blur-md">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#c6f135]">
                        <Navigation className="h-3 w-3" />
                        Following Trail
                      </div>
                      <div className="truncate text-sm font-semibold text-white">
                        {walkingSpot.name}
                      </div>
                    </div>
                    <button
                      onClick={handleStopWalking}
                      className="flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                    >
                      <X className="h-3.5 w-3.5" />
                      Exit
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-zinc-800 pt-2 text-xs">
                    <div>
                      <span className="text-zinc-400">Remaining: </span>
                      <span className="font-mono font-semibold tabular-nums text-white">
                        {walkTelemetry
                          ? `${walkTelemetry.remainingKm} km`
                          : `${walkingSpot.distanceKm} km`}
                      </span>
                    </div>
                    <button
                      onClick={() => setSelectedSpot(walkingSpot)}
                      className="text-xs font-medium text-[#c6f135] hover:underline"
                    >
                      Full Details →
                    </button>
                  </div>
                </div>

                {walkTelemetry?.isOffTrail && (
                  <div className="flex items-center gap-2 rounded-2xl border border-rose-500/50 bg-rose-950/95 px-3 py-2 text-xs font-medium text-rose-100 shadow-lg backdrop-blur-md">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                    <span>
                      Off trail by{" "}
                      <strong className="font-mono tabular-nums">
                        {walkTelemetry.offTrackMeters}m
                      </strong>{" "}
                      — head back toward the lime GPX line.
                    </span>
                  </div>
                )}

                {gpsError && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-950/90 px-3 py-1.5 text-xs text-amber-200">
                    GPS: {gpsError}
                  </div>
                )}
              </div>
            ) : (
              /* Standard Floating Map Search & Chips */
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3">
                <div className="pointer-events-auto relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter trails, 4x4, camps..."
                    className="w-full rounded-2xl border border-zinc-800/90 bg-[#090b0a]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 shadow-xl backdrop-blur-md outline-none focus:border-[#c6f135]/60"
                  />
                </div>

                <div className="no-scrollbar pointer-events-auto flex gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: "all", label: "All", Icon: null },
                      { id: "hiking", label: "Hiking", Icon: Mountain },
                      { id: "4x4", label: "4x4", Icon: Truck },
                      { id: "camping", label: "Camping", Icon: Tent },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = category === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setCategory(id)}
                        className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium shadow-md backdrop-blur-md ${
                          active
                            ? "border-[#c6f135] bg-[#c6f135] text-zinc-950"
                            : "border-zinc-800 bg-[#090b0a]/85 text-zinc-200"
                        }`}
                      >
                        {Icon && <Icon className="h-3 w-3" />}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Right Map Controls */}
            <div className="absolute right-3 top-32 z-10 flex flex-col gap-2">
              <button
                onClick={() => setMapTypeOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#090b0a]/90 px-2.5 py-2 text-xs font-medium text-zinc-200 shadow-lg backdrop-blur-md"
              >
                <Layers className="h-3.5 w-3.5 text-[#c6f135]" />
                {LAYER_LABELS[mapLayer]}
              </button>
              <button
                onClick={handleLocateMe}
                className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#090b0a]/90 px-2.5 py-2 text-xs font-medium text-zinc-200 shadow-lg backdrop-blur-md"
              >
                <Crosshair className="h-3.5 w-3.5 text-blue-400" />
                GPS
              </button>
            </div>

            {/* Google-Maps-Style Bottom Spot Preview Card */}
            {!walkingSpot && mapPreviewSpot && (
              <div className="absolute inset-x-3 bottom-3 z-10 rounded-3xl border border-zinc-800/90 bg-[#0c0f0d]/95 p-3.5 shadow-2xl backdrop-blur-md">
                <div className="flex items-start gap-3">
                  {mapPreviewSpot.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mapPreviewSpot.imageUrl}
                      alt={mapPreviewSpot.name}
                      className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-white">
                        {mapPreviewSpot.name}
                      </h3>
                      <button
                        onClick={() => setMapPreviewSpot(null)}
                        aria-label="Dismiss preview"
                        className="rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {mapPreviewSpot.region} · {mapPreviewSpot.difficulty}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 font-mono text-[11px] tabular-nums text-zinc-300">
                      <span className="text-[#c6f135]">
                        {mapPreviewSpot.distanceKm} km
                      </span>
                      <span>+{mapPreviewSpot.elevationGainM} m</span>
                      <span>
                        {mapPreviewSpot.landmarks?.length ?? 0} waypoints
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => handleStartTrail(mapPreviewSpot)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#c6f135] py-2.5 text-xs font-semibold text-zinc-950 hover:bg-[#d4f75c]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Start Trail
                  </button>
                  <button
                    onClick={() => setSelectedSpot(mapPreviewSpot)}
                    className="flex flex-1 items-center justify-center rounded-2xl border border-zinc-800 bg-[#141815] py-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
                  >
                    Full Details
                  </button>
                </div>
              </div>
            )}

            {/* Google-Maps-Style Map Type Bottom Sheet */}
            {mapTypeOpen && (
              <div
                onClick={() => setMapTypeOpen(false)}
                className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 backdrop-blur-xs"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-t-3xl border-t border-zinc-800 bg-[#0c0f0d] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">
                      Map Type
                    </h3>
                    <button
                      onClick={() => setMapTypeOpen(false)}
                      className="rounded-full p-1 text-zinc-400 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: "topo",
                          title: "Terrain",
                          desc: "Contours & peaks",
                          previewUrl:
                            "https://a.tile.opentopomap.org/12/2456/1629.png",
                        },
                        {
                          id: "satellite",
                          title: "Satellite",
                          desc: "Aerial imagery",
                          previewUrl:
                            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/12/1629/2456",
                        },
                        {
                          id: "street",
                          title: "Street",
                          desc: "Roads & towns",
                          previewUrl:
                            "https://tile.openstreetmap.org/12/2456/1629.png",
                        },
                      ] as const
                    ).map((opt) => {
                      const active = mapLayer === opt.id;
                      return (
                        <button
                          key={opt.id}
                          onClick={() => {
                            setMapLayer(opt.id);
                            setMapTypeOpen(false);
                          }}
                          className={`overflow-hidden rounded-2xl border p-1.5 text-left transition ${
                            active
                              ? "border-[#c6f135] bg-[#c6f135]/15"
                              : "border-zinc-800 bg-[#141815] hover:border-zinc-700"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={opt.previewUrl}
                            alt={opt.title}
                            className="h-16 w-full rounded-xl object-cover"
                          />
                          <div className="px-1 pt-2 pb-1">
                            <div
                              className={`text-xs font-semibold ${
                                active ? "text-[#c6f135]" : "text-white"
                              }`}
                            >
                              {opt.title}
                            </div>
                            <div className="mt-0.5 text-[10px] text-zinc-400">
                              {opt.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Landmark Step Slideshow Card */}
            {walkingSpot && currentStep && (
              <div className="absolute inset-x-3 bottom-3 z-10 rounded-2xl border border-zinc-800/90 bg-[#0c0f0d]/95 p-3 shadow-2xl backdrop-blur-md">
                <div className="flex items-center gap-3">
                  {currentStep.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={currentStep.imageUrl}
                      alt={currentStep.title}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#c6f135]/15 px-2 py-0.5 text-[10px] font-bold text-[#c6f135]">
                        {currentStep.badge}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        {slideIndex + 1} / {trailSteps.length}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-sm font-semibold text-white">
                      {currentStep.title}
                    </div>
                    {currentStep.description && (
                      <div className="line-clamp-1 text-xs text-zinc-400">
                        {currentStep.description}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() =>
                        setSlideIndex((i) =>
                          i === 0 ? trailSteps.length - 1 : i - 1
                        )
                      }
                      aria-label="Previous landmark"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-800 bg-[#141815] text-white"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() =>
                        setSlideIndex((i) => (i + 1) % trailSteps.length)
                      }
                      aria-label="Next landmark"
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#c6f135] text-zinc-950"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Notes on this landmark */}
                {(landmarkNotes[currentStep.id]?.length ?? 0) > 0 && (
                  <div className="mt-2 max-h-14 space-y-1 overflow-y-auto border-t border-zinc-800/80 pt-2">
                    {landmarkNotes[currentStep.id].map((note, idx) => (
                      <div
                        key={idx}
                        className="text-[11px] text-zinc-300"
                      >
                        • {note}
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleAddLandmarkNote}
                  className="mt-2 flex gap-1.5 border-t border-zinc-800/80 pt-2"
                >
                  <input
                    value={landmarkNoteText}
                    onChange={(e) => setLandmarkNoteText(e.target.value)}
                    placeholder="Add a note on this landmark..."
                    className="flex-1 rounded-xl border border-zinc-800 bg-[#141815] px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 outline-none"
                  />
                  <button
                    type="submit"
                    className="flex items-center justify-center rounded-xl bg-zinc-800 px-2.5 text-white hover:bg-zinc-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {activeTab === "record" && (
          <RecordView
            spots={filteredSpots}
            mapLayer={mapLayer}
            userPosition={userPosition}
            flyToUserTick={flyToUserTick}
            recording={recording}
            simulatingGps={simulatingGps}
            recordedTrack={recordedTrack}
            recordedCheckpoints={recordedCheckpoints}
            recordedDistanceKm={recordedDistanceKm}
            elapsedSeconds={elapsedSeconds}
            gpsError={gpsError}
            onLocateMe={handleLocateMe}
            onCycleMapLayer={cycleMapLayer}
            onToggleSimulateGps={handleToggleSimulateGps}
            onToggleRecording={toggleRecording}
            onAddCheckpoint={(cp) =>
              setRecordedCheckpoints((prev) => [...prev, cp])
            }
            onOpenUpload={() => {
              setPendingRecordedTrack(null);
              setUploadOpen(true);
            }}
          />
        )}

        {activeTab === "account" && (
          <div className="flex h-full flex-col overflow-y-auto bg-[#090b0a] px-4 pt-5 pb-24">
            <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
              Profile
            </p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
              Account
            </h1>

            <div className="mt-5 rounded-3xl border border-zinc-800/90 bg-[#141815] p-4">
              <div className="text-xs text-zinc-400">Status</div>
              <div className="mt-1 text-base font-medium text-white">
                {user ? user.email : "Guest (Local Mode)"}
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                {isSupabaseConfigured()
                  ? "Connected to Supabase cloud storage."
                  : "Demo mode active. Add Supabase keys in .env.local to sync routes, bookmarks, and comments."}
              </p>
              <button
                onClick={() => setAuthOpen(true)}
                className="mt-4 w-full rounded-2xl bg-[#c6f135] py-2.5 text-sm font-semibold text-zinc-950 hover:bg-[#d4f75c]"
              >
                {user ? "Manage Account" : "Sign In / Create Account"}
              </button>
            </div>

            {/* Role Selector */}
            <div className="mt-4 rounded-3xl border border-zinc-800/90 bg-[#141815] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Shield className="h-3.5 w-3.5 text-[#c6f135]" />
                Active Role
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                Creators/Admins can swipe right to edit or left to delete tracks.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "admin", label: "Creator / Admin" },
                    { id: "explorer", label: "Explorer" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setRole(item.id)}
                    className={`rounded-xl border py-2 text-xs font-medium transition ${
                      role === item.id
                        ? "border-[#c6f135] bg-[#c6f135]/15 text-[#c6f135]"
                        : "border-zinc-800 bg-[#0c0f0d] text-zinc-400"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
                <div className="text-[11px] text-zinc-400">Total Spots</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                  {spots.length}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
                <div className="text-[11px] text-zinc-400">Saved</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#c6f135]">
                  {bookmarkedIds.size}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-800/80 bg-[#141815] p-3">
                <div className="text-[11px] text-zinc-400">Uploaded</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                  {spots.filter((s) => s.isUserUploaded).length}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Native Bottom Tab Bar */}
      <nav className="z-20 grid grid-cols-4 border-t border-zinc-800/80 bg-[#090b0a]/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        {(
          [
            { id: "explore", label: "Explore", Icon: Compass },
            { id: "map", label: "Map", Icon: MapIcon },
            { id: "record", label: "Record", Icon: Radio },
            { id: "account", label: "Account", Icon: UserIcon },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center gap-1 rounded-xl py-1 text-[11px] font-medium transition ${
                active ? "text-[#c6f135]" : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  id === "record" && recording ? "animate-pulse text-rose-400" : ""
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <SpotDrawer
        spot={selectedSpot}
        isBookmarked={selectedSpot ? bookmarkedIds.has(selectedSpot.id) : false}
        isOfflineSaved={selectedSpot ? offlineIds.has(selectedSpot.id) : false}
        savingOffline={savingOffline}
        comments={selectedSpot ? commentsBySpot[selectedSpot.id] ?? [] : []}
        userPhotos={selectedSpot ? userPhotosBySpot[selectedSpot.id] ?? [] : []}
        ratings={selectedSpot ? ratingsBySpot[selectedSpot.id] ?? [] : []}
        onToggleBookmark={handleToggleBookmark}
        onToggleOffline={handleToggleOffline}
        onAddComment={handleAddComment}
        onAddUserPhoto={handleAddUserPhoto}
        onAddRating={handleAddRating}
        onStartTrail={handleStartTrail}
        onClose={() => setSelectedSpot(null)}
      />

      <AuthModal
        open={authOpen}
        user={user}
        onClose={() => setAuthOpen(false)}
      />

      <FilterSheet
        open={filterSheetOpen}
        filters={filters}
        availableRegions={availableRegions}
        matchCount={filteredSpots.length}
        onChange={setFilters}
        onClose={() => setFilterSheetOpen(false)}
      />

      {editingSpot && (
        <EditTrailModal
          spot={editingSpot}
          onClose={() => setEditingSpot(null)}
          onSave={handleUpdateSpot}
        />
      )}

      {uploadOpen && (
        <UploadGpxModal
          user={user}
          initialTrack={pendingRecordedTrack}
          initialLandmarks={
            pendingRecordedTrack ? recordedCheckpoints : undefined
          }
          initialDurationMin={
            pendingRecordedTrack
              ? Math.max(1, Math.round(elapsedSeconds / 60))
              : undefined
          }
          onClose={() => setUploadOpen(false)}
          onSaved={(newSpot) => {
            setSpots((prev) => [newSpot, ...prev]);
            setSelectedSpot(newSpot);
            setPendingRecordedTrack(null);
          }}
        />
      )}
    </div>
  );
}
