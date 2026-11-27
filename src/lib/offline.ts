import type { Spot } from "@/lib/types";

const OFFLINE_SPOTS_KEY = "darb_offline_spots_v1";
const CACHE_NAME = "darb-offline-v1";

export function getOfflineSpots(): Spot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(OFFLINE_SPOTS_KEY);
    return raw ? (JSON.parse(raw) as Spot[]) : [];
  } catch {
    return [];
  }
}

export function getOfflineSpotIds(): Set<string> {
  return new Set(getOfflineSpots().map((s) => s.id));
}

function lngLatToTile(lng: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return [x, y];
}

function getTrailTileUrls(spot: Spot): string[] {
  const coords =
    spot.coordinates.length >= 1 ? spot.coordinates : [spot.center];
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  const urls: string[] = [];
  for (const z of [12, 13, 14]) {
    const [x1, y2] = lngLatToTile(minLng, minLat, z);
    const [x2, y1] = lngLatToTile(maxLng, maxLat, z);
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    for (let x = minX; x <= maxX && urls.length < 48; x++) {
      for (let y = minY; y <= maxY && urls.length < 48; y++) {
        urls.push(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
      }
    }
  }
  return urls;
}

export async function saveSpotOffline(spot: Spot): Promise<void> {
  const existing = getOfflineSpots().filter((s) => s.id !== spot.id);
  localStorage.setItem(OFFLINE_SPOTS_KEY, JSON.stringify([spot, ...existing]));

  if (typeof caches === "undefined") return;
  const cache = await caches.open(CACHE_NAME);

  const photoUrls = [
    ...(spot.photos ?? []),
    ...(spot.imageUrl ? [spot.imageUrl] : []),
    ...(spot.landmarks?.map((l) => l.imageUrl).filter(Boolean) as string[]),
  ];
  const tileUrls = getTrailTileUrls(spot);

  await Promise.allSettled(
    [...new Set([...photoUrls, ...tileUrls])].map(async (url) => {
      try {
        const res = await fetch(url, { mode: "cors" });
        if (res.ok) await cache.put(url, res);
      } catch {
        // Ignore individual tile/photo fetch errors
      }
    })
  );
}

export function removeSpotOffline(spotId: string): void {
  const next = getOfflineSpots().filter((s) => s.id !== spotId);
  localStorage.setItem(OFFLINE_SPOTS_KEY, JSON.stringify(next));
}
