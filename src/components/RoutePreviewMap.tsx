"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type { Spot } from "@/lib/types";

interface RoutePreviewMapProps {
  spot: Spot;
}

export default function RoutePreviewMap({ spot }: RoutePreviewMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const coords =
      spot.coordinates.length >= 2 ? spot.coordinates : [spot.center];

    const map = new maplibregl.Map({
      container: containerRef.current,
      interactive: false,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          basemap: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
          },
        },
        layers: [
          {
            id: "basemap",
            type: "raster",
            source: "basemap",
          },
        ],
      },
      center: spot.center,
      zoom: 12,
    });

    const addRouteOverlay = () => {
      if (map.getSource("preview-route")) return;

      map.addSource("preview-route", {
        type: "geojson",
        data: {
          type: "Feature",
          geometry: {
            type: coords.length >= 2 ? "LineString" : "Point",
            coordinates: coords.length >= 2 ? coords : coords[0],
          } as GeoJSON.Geometry,
          properties: {},
        },
      });

      if (coords.length >= 2) {
        map.addLayer({
          id: "preview-route-casing",
          type: "line",
          source: "preview-route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#090b0a",
            "line-width": 7,
          },
        });

        map.addLayer({
          id: "preview-route-line",
          type: "line",
          source: "preview-route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#c6f135",
            "line-width": 4,
          },
        });

        const startEl = document.createElement("div");
        startEl.className =
          "h-3 w-3 rounded-full border-2 border-[#090b0a] bg-[#c6f135]";
        new maplibregl.Marker({ element: startEl })
          .setLngLat(coords[0])
          .addTo(map);

        const endEl = document.createElement("div");
        endEl.className =
          "h-3 w-3 rounded-full border-2 border-[#090b0a] bg-white";
        new maplibregl.Marker({ element: endEl })
          .setLngLat(coords[coords.length - 1])
          .addTo(map);

        if (spot.landmarks) {
          for (const lm of spot.landmarks) {
            const lmEl = document.createElement("div");
            lmEl.className =
              "rounded-full border border-black/70 bg-zinc-950/90 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow";
            lmEl.textContent = lm.name;
            new maplibregl.Marker({ element: lmEl, offset: [0, -10] })
              .setLngLat(lm.coordinates)
              .addTo(map);
          }
        }

        const bounds = new maplibregl.LngLatBounds(coords[0], coords[0]);
        for (const c of coords) bounds.extend(c);
        map.fitBounds(bounds, { padding: 36, maxZoom: 14.5, duration: 0 });
      } else {
        map.addLayer({
          id: "preview-point",
          type: "circle",
          source: "preview-route",
          paint: {
            "circle-radius": 7,
            "circle-color": "#c6f135",
            "circle-stroke-width": 2,
            "circle-stroke-color": "#090b0a",
          },
        });
      }
    };

    // style.load fires immediately for inline styles without waiting on remote tiles
    map.on("style.load", addRouteOverlay);
    map.on("load", addRouteOverlay);
    map.on("error", () => {
      // Ignore transient raster tile decode errors
    });

    return () => {
      map.remove();
    };
  }, [spot]);

  return (
    <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-zinc-800/80 bg-[#141815]">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-2 left-2 rounded-full border border-zinc-800 bg-[#090b0a]/85 px-2.5 py-0.5 text-[10px] font-medium text-zinc-200 backdrop-blur-md">
        Full Route ({spot.coordinates.length} pts)
      </div>
    </div>
  );
}
