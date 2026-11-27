export type SpotCategory = "hiking" | "4x4" | "camping";

export type Difficulty = "Easy" | "Moderate" | "Hard";

export type MapLayer = "topo" | "satellite" | "street";

export type LandmarkType =
  | "trailhead"
  | "viewpoint"
  | "water"
  | "hazard"
  | "camp";

export interface Landmark {
  id: string;
  name: string;
  type: LandmarkType;
  description?: string;
  imageUrl?: string;
  /** [lng, lat] */
  coordinates: [number, number];
}

export type TrailCondition = "Clear" | "Muddy" | "Snow" | "Blocked";

export interface TrailComment {
  id: string;
  spotId: string;
  author: string;
  condition: TrailCondition;
  text: string;
  createdAt: string;
}

export interface CommunityPhoto {
  id: string;
  spotId: string;
  landmarkId?: string;
  landmarkName?: string;
  url: string;
  addedBy: string;
  createdAt: string;
}

export interface TrailRating {
  id: string;
  spotId: string;
  author: string;
  scenery: number;
  clarity: number;
  access: number;
  createdAt: string;
}

export interface Spot {
  id: string;
  name: string;
  region: string;
  category: SpotCategory;
  difficulty: Difficulty;
  distanceKm: number;
  elevationGainM: number;
  durationMin?: number;
  avgSpeedKmh?: number;
  maxSpeedKmh?: number;
  bestSeason?: string;
  surface?: string;
  clearanceNote?: string;
  description: string;
  imageUrl?: string;
  photos?: string[];
  igHandle?: string;
  igPostUrl?: string;
  elevationProfile?: number[];
  landmarks?: Landmark[];
  /** [lng, lat] */
  center: [number, number];
  /** [lng, lat][] */
  coordinates: [number, number][];
  isUserUploaded?: boolean;
  createdBy?: string;
}
