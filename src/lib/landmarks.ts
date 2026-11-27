import {
  AlertTriangle,
  Droplets,
  Eye,
  Flag,
  Tent,
  type LucideIcon,
} from "lucide-react";
import type { LandmarkType } from "@/lib/types";

export interface LandmarkMeta {
  label: string;
  color: string;
  /** Compact inline SVG for MapLibre DOM markers */
  svg: string;
  Icon: LucideIcon;
}

export const LANDMARK_META: Record<LandmarkType, LandmarkMeta> = {
  trailhead: {
    label: "Start",
    color: "#c6f135",
    Icon: Flag,
    svg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>',
  },
  viewpoint: {
    label: "Viewpoint",
    color: "#38bdf8",
    Icon: Eye,
    svg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  },
  water: {
    label: "Water",
    color: "#60a5fa",
    Icon: Droplets,
    svg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>',
  },
  hazard: {
    label: "Hazard",
    color: "#f59e0b",
    Icon: AlertTriangle,
    svg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
  },
  camp: {
    label: "Camp",
    color: "#a78bfa",
    Icon: Tent,
    svg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 21 14 3"/><path d="M20.5 21 10 3"/><path d="M15.5 21 12 15l-3.5 6"/><path d="M2 21h20"/></svg>',
  },
};
