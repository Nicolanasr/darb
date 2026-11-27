"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import { LANDMARK_META } from "@/lib/landmarks";
import type { Landmark, MapLayer, Spot } from "@/lib/types";

const LEBANON_CENTER: [number, number] = [35.8623, 33.8547];

const TILE_SOURCES: Record<MapLayer, { tiles: string[]; attribution: string }> = {
  topo: {
    tiles: [
      "https://a.tile.opentopomap.org/{z}/{x}/{y}.png",
      "https://b.tile.opentopomap.org/{z}/{x}/{y}.png",
    ],
    attribution: "© OpenStreetMap contributors, SRTM | © OpenTopoMap",
  },
  satellite: {
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    ],
    attribution: "© Esri, Maxar, Earthstar Geographics",
  },
  street: {
    tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
    attribution: "© OpenStreetMap contributors",
  },
};

function buildStyle(layer: MapLayer): maplibregl.StyleSpecification {
  const src = TILE_SOURCES[layer];
  return {
    version: 8,
    sources: {
      basemap: {
        type: "raster",
        tiles: src.tiles,
        tileSize: 256,
        attribution: src.attribution,
      },
    },
    layers: [
      {
        id: "basemap",
        type: "raster",
        source: "basemap",
        minzoom: 0,
        maxzoom: 19,
      },
    ],
  };
}

interface DarbMapProps {
  spots: Spot[];
  selectedSpot: Spot | null;
  walkingSpot: Spot | null;
  onSelectSpot: (spot: Spot | null) => void;
  focusedCoords?: [number, number] | null;
  extraCheckpoints?: Landmark[];
  onSelectLandmark?: (landmarkId: string) => void;
  mapLayer: MapLayer;
  userPosition: [number, number] | null;
  recordedTrack: [number, number][];
  flyToUserTick: number;
}

export default function DarbMap({
  spots,
  selectedSpot,
  walkingSpot,
  onSelectSpot,
  focusedCoords,
  extraCheckpoints,
  onSelectLandmark,
  mapLayer,
  userPosition,
  recordedTrack,
  flyToUserTick,
}: DarbMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const spotsRef = useRef(spots);
  const onSelectRef = useRef(onSelectSpot);
  const onSelectLandmarkRef = useRef(onSelectLandmark);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const landmarkMarkersRef = useRef<maplibregl.Marker[]>([]);
  const endpointMarkersRef = useRef<maplibregl.Marker[]>([]);
  const isFirstStyleRef = useRef(true);

  const activeSpot = walkingSpot ?? selectedSpot;
  const activeSpotRef = useRef(activeSpot);
  const recordedTrackRef = useRef(recordedTrack);

  useEffect(() => {
    spotsRef.current = spots;
    onSelectRef.current = onSelectSpot;
    onSelectLandmarkRef.current = onSelectLandmark;
    activeSpotRef.current = activeSpot;
    recordedTrackRef.current = recordedTrack;
  }, [spots, onSelectSpot, onSelectLandmark, activeSpot, recordedTrack]);

  function syncOverlaySources(
    map: maplibregl.Map,
    currentSpots: Spot[],
    focusedSpot: Spot | null,
    track: [number, number][]
  ) {
    const pinsGeoJson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: currentSpots.map((s) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: s.center },
        properties: {
          id: s.id,
          category: s.category,
          selected: focusedSpot?.id === s.id ? 1 : 0,
        },
      })),
    };

    const routesGeoJson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: currentSpots
        .filter((s) => s.coordinates.length >= 2)
        .map((s) => ({
          type: "Feature",
          geometry: { type: "LineString", coordinates: s.coordinates },
          properties: {
            id: s.id,
            category: s.category,
            selected: focusedSpot?.id === s.id ? 1 : 0,
          },
        })),
    };

    const recordedGeoJson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features:
        track.length >= 2
          ? [
              {
                type: "Feature",
                geometry: { type: "LineString", coordinates: track },
                properties: {},
              },
            ]
          : [],
    };

    if (!map.getSource("routes")) {
      map.addSource("routes", { type: "geojson", data: routesGeoJson });
      map.addLayer({
        id: "routes-casing",
        type: "line",
        source: "routes",
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": "#090b0a",
          "line-width": ["case", ["==", ["get", "selected"], 1], 8, 5],
          "line-opacity": ["case", ["==", ["get", "selected"], 1], 0.9, 0.5],
        },
      });
      map.addLayer({
        id: "routes-line",
        type: "line",
        source: "routes",
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": [
            "case",
            ["==", ["get", "selected"], 1],
            "#c6f135",
            [
              "match",
              ["get", "category"],
              "hiking",
              "#10b981",
              "4x4",
              "#f59e0b",
              "camping",
              "#0ea5e9",
              "#10b981",
            ],
          ],
          "line-width": ["case", ["==", ["get", "selected"], 1], 5, 3],
          "line-opacity": ["case", ["==", ["get", "selected"], 1], 1, 0.85],
        },
      });
    } else {
      (map.getSource("routes") as maplibregl.GeoJSONSource).setData(routesGeoJson);
    }

    if (!map.getSource("recorded-track")) {
      map.addSource("recorded-track", { type: "geojson", data: recordedGeoJson });
      map.addLayer({
        id: "recorded-track-line",
        type: "line",
        source: "recorded-track",
        paint: {
          "line-color": "#f43f5e",
          "line-width": 4,
        },
      });
    } else {
      (map.getSource("recorded-track") as maplibregl.GeoJSONSource).setData(
        recordedGeoJson
      );
    }

    if (!map.getSource("pins")) {
      map.addSource("pins", { type: "geojson", data: pinsGeoJson });
      map.addLayer({
        id: "pins-circle",
        type: "circle",
        source: "pins",
        paint: {
          "circle-radius": ["case", ["==", ["get", "selected"], 1], 10, 7],
          "circle-color": [
            "case",
            ["==", ["get", "selected"], 1],
            "#c6f135",
            [
              "match",
              ["get", "category"],
              "hiking",
              "#10b981",
              "4x4",
              "#f59e0b",
              "camping",
              "#0ea5e9",
              "#10b981",
            ],
          ],
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#090b0a",
        },
      });
    } else {
      (map.getSource("pins") as maplibregl.GeoJSONSource).setData(pinsGeoJson);
    }
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(mapLayer),
      center: LEBANON_CENTER,
      zoom: 8.6,
      maxBounds: [
        [34.5, 32.8],
        [37.2, 34.9],
      ],
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true }),
      "bottom-right"
    );

    const ensureOverlays = () => {
      try {
        syncOverlaySources(
          map,
          spotsRef.current,
          activeSpotRef.current,
          recordedTrackRef.current
        );
      } catch {
        // Style not ready yet
      }
    };

    map.on("style.load", ensureOverlays);
    map.on("load", ensureOverlays);
    map.on("error", () => {
      // Ignore transient raster tile decode/network errors
    });

    map.on("click", "pins-circle", (e) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (!id) return;
      const found = spotsRef.current.find((s) => s.id === id) || null;
      onSelectRef.current(found);
    });

    map.on("click", "routes-line", (e) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (!id) return;
      const found = spotsRef.current.find((s) => s.id === id) || null;
      onSelectRef.current(found);
    });

    map.on("click", (e) => {
      const hits = map.queryRenderedFeatures(e.point, {
        layers: ["pins-circle", "routes-line"],
      });
      if (hits.length === 0) {
        onSelectRef.current(null);
      }
    });

    map.on("mouseenter", "pins-circle", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "pins-circle", () => {
      map.getCanvas().style.cursor = "";
    });

    mapRef.current = map;

    return () => {
      landmarkMarkersRef.current.forEach((m) => m.remove());
      landmarkMarkersRef.current = [];
      endpointMarkersRef.current.forEach((m) => m.remove());
      endpointMarkersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      isFirstStyleRef.current = true;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isFirstStyleRef.current) {
      isFirstStyleRef.current = false;
      return;
    }
    map.setStyle(buildStyle(mapLayer));
    map.once("style.load", () => {
      syncOverlaySources(map, spots, activeSpot, recordedTrack);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getStyle()) return;
    try {
      syncOverlaySources(map, spots, activeSpot, recordedTrack);
    } catch {
      // Style may still be initializing; style.load handler will sync it.
    }
  }, [spots, activeSpot, recordedTrack]);

  // Render landmarks for the active/walking trail, or compact dots for all filtered spots
  useEffect(() => {
    const map = mapRef.current;
    landmarkMarkersRef.current.forEach((m) => m.remove());
    landmarkMarkersRef.current = [];

    if (!map) return;

    const baseLandmarks = activeSpot
      ? (activeSpot.landmarks ?? []).map((lm) => ({ lm, labeled: true }))
      : spots.flatMap((s) =>
          (s.landmarks ?? []).map((lm) => ({ lm, labeled: false }))
        );

    const landmarksToShow = [
      ...baseLandmarks,
      ...(extraCheckpoints ?? []).map((lm) => ({ lm, labeled: true })),
    ];

    for (const { lm, labeled } of landmarksToShow) {
      const meta = LANDMARK_META[lm.type];
      const el = document.createElement("div");
      if (labeled) {
        el.className =
          "flex items-center gap-1.5 rounded-full border border-black/60 bg-zinc-950/95 px-2 py-0.5 text-[10px] font-semibold text-white shadow-lg cursor-pointer";
        const iconWrap = document.createElement("span");
        iconWrap.className = "inline-flex items-center justify-center";
        iconWrap.style.color = meta.color;
        iconWrap.innerHTML = meta.svg;
        const text = document.createElement("span");
        text.textContent = lm.name;
        el.appendChild(iconWrap);
        el.appendChild(text);
      } else {
        el.className =
          "flex h-5 w-5 items-center justify-center rounded-full border border-zinc-950 bg-zinc-950/90 shadow cursor-pointer";
        el.style.color = meta.color;
        el.innerHTML = meta.svg;
      }

      const imgHtml = lm.imageUrl
        ? `<img src="${lm.imageUrl}" alt="${lm.name}" style="width:180px;height:96px;object-fit:cover;border-radius:8px;margin-bottom:6px;display:block;" />`
        : "";

      const popup = new maplibregl.Popup({ offset: 14, closeButton: false }).setHTML(
        `<div style="color:#090b0a;font-size:12px;line-height:1.3;max-width:180px">${imgHtml}<strong>${lm.name}</strong><div style="font-size:10px;opacity:0.7">${meta.label.toUpperCase()}${lm.description ? ` · ${lm.description}` : ""}</div></div>`
      );

      el.addEventListener("click", () => {
        onSelectLandmarkRef.current?.(lm.id);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(lm.coordinates)
        .setPopup(popup)
        .addTo(map);
      landmarkMarkersRef.current.push(marker);
    }

    // Start & End markers for the active trail
    endpointMarkersRef.current.forEach((m) => m.remove());
    endpointMarkersRef.current = [];
    if (activeSpot && activeSpot.coordinates.length >= 2) {
      const startCoord = activeSpot.coordinates[0];
      const endCoord =
        activeSpot.coordinates[activeSpot.coordinates.length - 1];

      const startEl = document.createElement("div");
      startEl.className =
        "rounded-full border border-black/70 bg-[#c6f135] px-2 py-0.5 text-[10px] font-bold text-zinc-950 shadow-lg";
      startEl.textContent = "START";
      endpointMarkersRef.current.push(
        new maplibregl.Marker({ element: startEl })
          .setLngLat(startCoord)
          .addTo(map)
      );

      const endEl = document.createElement("div");
      endEl.className =
        "rounded-full border border-black/70 bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-950 shadow-lg";
      endEl.textContent = "END";
      endpointMarkersRef.current.push(
        new maplibregl.Marker({ element: endEl }).setLngLat(endCoord).addTo(map)
      );
    }
  }, [activeSpot, spots, extraCheckpoints]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedCoords) return;
    map.flyTo({
      center: focusedCoords,
      zoom: Math.max(map.getZoom(), 15),
      duration: 600,
    });
  }, [focusedCoords]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeSpot || focusedCoords) return;

    if (activeSpot.coordinates.length >= 2) {
      const bounds = new maplibregl.LngLatBounds(
        activeSpot.coordinates[0],
        activeSpot.coordinates[0]
      );
      for (const c of activeSpot.coordinates) bounds.extend(c);
      map.fitBounds(bounds, { padding: 70, maxZoom: 14.5, duration: 750 });
    } else {
      map.flyTo({
        center: activeSpot.center,
        zoom: Math.max(map.getZoom(), 12.5),
        duration: 700,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSpot]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userPosition) return;

    if (!userMarkerRef.current) {
      const el = document.createElement("div");
      el.className =
        "h-4 w-4 rounded-full bg-blue-500 border-2 border-white shadow-[0_0_0_6px_rgba(59,130,246,0.3)]";
      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat(userPosition)
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat(userPosition);
    }
  }, [userPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userPosition || flyToUserTick === 0) return;
    map.flyTo({ center: userPosition, zoom: 14, duration: 700 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyToUserTick]);

  return <div ref={containerRef} className="h-full w-full" />;
}
