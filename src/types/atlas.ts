export type EraId =
  | 'bronze'
  | 'classical'
  | 'medieval'
  | 'renaissance'
  | 'industrial'
  | 'modern';

export interface EraDefinition {
  id: EraId;
  name: string;
  rangeLabel: string;
  startYear: number;
  endYear: number;
  mapFilterLight: string;
  mapFilterDark: string;
  accentHex: string;
  summary: string;
}

export interface HistoricalHotspot {
  id: string;
  title: string;
  modernName: string;
  historicalName: string;
  lat: number;
  lng: number;
  peakYear: number;
  activeSpan: [number, number];
  era: EraId;
  region: string;
  summary: string;
  tags: string[];
}

export interface NearbyRipple {
  name: string;
  lat: number;
  lng: number;
  distanceNote: string;
  eraSignificance: string;
}

export interface WikiAnchor {
  title: string;
  extract: string;
  url: string;
  distMeters?: number;
}

export type EngineSource = 'gemini' | 'groq' | 'geo-synthesis';

export interface ChronicleResponse {
  placeTitle: string;
  modernName: string;
  historicalName: string;
  lat: number;
  lng: number;
  year: number;
  eraName: string;
  headline: string;
  whatStoodHere: string;
  sensoryScene: {
    sights: string;
    sounds: string;
    dailyLife: string;
  };
  dispatch: {
    authorRole: string;
    dateLabel: string;
    quote: string;
  };
  thenVsNow: {
    then: string;
    now: string;
  };
  nearbyRipples: NearbyRipple[];
  wikiAnchors: WikiAnchor[];
  engineSource: EngineSource;
}

export interface AskMessage {
  id: string;
  role: 'user' | 'historian';
  text: string;
  engineSource?: EngineSource;
}

export type AiProviderPreference = 'auto' | 'gemini' | 'groq' | 'keyless';

export interface AiSettings {
  provider: AiProviderPreference;
  apiKey: string;
}

export type ThemeMode = 'light' | 'dark';
