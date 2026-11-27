import type { Landmark, LandmarkType } from "@/lib/types";

export function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function totalDistanceKm(coords: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineKm(coords[i - 1], coords[i]);
  }
  return Math.round(total * 100) / 100;
}

/**
 * Returns approximate minimum distance in meters from a point to a polyline track.
 * Uses local equirectangular projection for fast segment projection.
 */
export function distanceToTrackMeters(
  point: [number, number],
  track: [number, number][]
): number {
  if (track.length === 0) return 0;
  if (track.length === 1) return haversineKm(point, track[0]) * 1000;

  const refLatRad = (point[1] * Math.PI) / 180;
  const cosLat = Math.cos(refLatRad);
  const toXY = ([lng, lat]: [number, number]): [number, number] => [
    (lng - point[0]) * 111320 * cosLat,
    (lat - point[1]) * 110540,
  ];

  let minSq = Infinity;
  for (let i = 1; i < track.length; i++) {
    const [ax, ay] = toXY(track[i - 1]);
    const [bx, by] = toXY(track[i]);
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq === 0
        ? 0
        : Math.max(0, Math.min(1, (-ax * dx + -ay * dy) / lenSq));
    const px = ax + t * dx;
    const py = ay + t * dy;
    const distSq = px * px + py * py;
    if (distSq < minSq) minSq = distSq;
  }

  return Math.round(Math.sqrt(minSq));
}

export function distanceRemainingKm(
  point: [number, number],
  track: [number, number][]
): number {
  if (track.length < 2) return 0;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < track.length; i++) {
    const d = haversineKm(point, track[i]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return totalDistanceKm(track.slice(bestIdx));
}

export interface ParsedGpx {
  name: string;
  coordinates: [number, number][];
  distanceKm: number;
  elevationGainM: number;
  elevationProfile: number[];
  landmarks: Landmark[];
}

function inferLandmarkType(text: string): LandmarkType {
  const t = text.toLowerCase();
  if (t.includes("water") || t.includes("spring") || t.includes("river")) {
    return "water";
  }
  if (t.includes("camp") || t.includes("tent")) return "camp";
  if (t.includes("hazard") || t.includes("danger") || t.includes("steep")) {
    return "hazard";
  }
  if (t.includes("start") || t.includes("trailhead") || t.includes("gate")) {
    return "trailhead";
  }
  return "viewpoint";
}

function downsample(values: number[], maxPoints = 32): number[] {
  if (values.length <= maxPoints) return values;
  const out: number[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.floor((i * (values.length - 1)) / (maxPoints - 1));
    out.push(Math.round(values[idx]));
  }
  return out;
}

export async function fetchElevationProfile(
  coords: [number, number][]
): Promise<{ profile: number[]; gainM: number }> {
  if (coords.length < 2) return { profile: [], gainM: 0 };

  const maxSamples = 24;
  const sampled: [number, number][] = [];
  if (coords.length <= maxSamples) {
    sampled.push(...coords);
  } else {
    for (let i = 0; i < maxSamples; i++) {
      const idx = Math.floor((i * (coords.length - 1)) / (maxSamples - 1));
      sampled.push(coords[idx]);
    }
  }

  const lats = sampled.map((c) => c[1].toFixed(5)).join(",");
  const lngs = sampled.map((c) => c[0].toFixed(5)).join(",");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`,
      { signal: controller.signal }
    );
    if (!res.ok) return { profile: [], gainM: 0 };
    const data = (await res.json()) as { elevation?: number[] };
    const eles = (data.elevation ?? []).filter((n) => Number.isFinite(n));
    if (eles.length < 2) return { profile: [], gainM: 0 };

    let gainM = 0;
    for (let i = 1; i < eles.length; i++) {
      const diff = eles[i] - eles[i - 1];
      if (diff > 0) gainM += diff;
    }
    return {
      profile: eles.map((n) => Math.round(n)),
      gainM: Math.round(gainM),
    };
  } catch {
    return { profile: [], gainM: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export function parseGpx(xmlText: string): ParsedGpx {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error("Invalid GPX XML file.");
  }

  const name =
    doc.querySelector("trk > name")?.textContent?.trim() ||
    doc.querySelector("metadata > name")?.textContent?.trim() ||
    doc.querySelector("rte > name")?.textContent?.trim() ||
    "Uploaded Route";

  // Support track points, route points, or waypoints in priority order.
  let ptNodes = Array.from(doc.querySelectorAll("trkpt"));
  if (ptNodes.length === 0) ptNodes = Array.from(doc.querySelectorAll("rtept"));
  if (ptNodes.length === 0) ptNodes = Array.from(doc.querySelectorAll("wpt"));

  const coordinates: [number, number][] = [];
  const elevations: number[] = [];

  for (const pt of ptNodes) {
    const lat = Number(pt.getAttribute("lat"));
    const lon = Number(pt.getAttribute("lon"));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    coordinates.push([lon, lat]);

    const eleText = pt.querySelector("ele")?.textContent;
    if (eleText !== null && eleText !== undefined) {
      const ele = Number(eleText);
      if (Number.isFinite(ele)) elevations.push(ele);
    }
  }

  if (coordinates.length === 0) {
    throw new Error("No valid GPS coordinates found in GPX file.");
  }

  let elevationGainM = 0;
  for (let i = 1; i < elevations.length; i++) {
    const diff = elevations[i] - elevations[i - 1];
    if (diff > 0) elevationGainM += diff;
  }

  // Extract <wpt> waypoints as map landmarks.
  const wptNodes = Array.from(doc.querySelectorAll("wpt"));
  const landmarks: Landmark[] = [];
  wptNodes.forEach((wpt, idx) => {
    const lat = Number(wpt.getAttribute("lat"));
    const lon = Number(wpt.getAttribute("lon"));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const lmName =
      wpt.querySelector("name")?.textContent?.trim() || `Waypoint ${idx + 1}`;
    const desc =
      wpt.querySelector("desc")?.textContent?.trim() ||
      wpt.querySelector("cmt")?.textContent?.trim() ||
      undefined;
    const sym = wpt.querySelector("sym")?.textContent?.trim() || "";
    landmarks.push({
      id: `gpx-wpt-${Date.now()}-${idx}`,
      name: lmName,
      type: inferLandmarkType(`${lmName} ${sym}`),
      description: desc,
      coordinates: [lon, lat],
    });
  });

  return {
    name,
    coordinates,
    distanceKm: totalDistanceKm(coordinates),
    elevationGainM: Math.round(elevationGainM),
    elevationProfile: downsample(elevations),
    landmarks,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildGpx(
  name: string,
  coordinates: [number, number][],
  landmarks?: Landmark[]
): string {
  const wpts = (landmarks ?? [])
    .map(
      (lm) =>
        `  <wpt lat="${lm.coordinates[1].toFixed(6)}" lon="${lm.coordinates[0].toFixed(6)}">\n    <name>${escapeXml(lm.name)}</name>\n    <sym>${escapeXml(lm.type)}</sym>${
          lm.description ? `\n    <desc>${escapeXml(lm.description)}</desc>` : ""
        }\n  </wpt>`
    )
    .join("\n");

  const pts = coordinates
    .map(
      ([lng, lat]) =>
        `      <trkpt lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}" />`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Darb Lebanon" xmlns="http://www.topografix.com/GPX/1/1">
${wpts ? `${wpts}\n` : ""}  <trk>
    <name>${escapeXml(name)}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
}

export function downloadGpxFile(
  name: string,
  coordinates: [number, number][],
  landmarks?: Landmark[]
) {
  const xml = buildGpx(name, coordinates, landmarks);
  const blob = new Blob([xml], { type: "application/gpx+xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.gpx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
