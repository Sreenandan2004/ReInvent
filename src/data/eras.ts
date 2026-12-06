import { EraDefinition, EraId } from '../types/atlas';

export const MIN_YEAR = -3000;
export const MAX_YEAR = 2026;
export const SLIDER_MAX = 1000;

export const ERAS: EraDefinition[] = [
  {
    id: 'bronze',
    name: 'Bronze & Early Iron',
    rangeLabel: '3000 – 500 BCE',
    startYear: -3000,
    endYear: -501,
    mapFilterLight: 'sepia(0.28) saturate(0.86) contrast(0.98) brightness(0.99)',
    mapFilterDark: 'sepia(0.22) saturate(0.85) contrast(1.04) brightness(0.95)',
    accentHex: '#B45309',
    summary: 'River-valley cities, cuneiform tablets, monumental stone, and early maritime trade.',
  },
  {
    id: 'classical',
    name: 'Classical Antiquity',
    rangeLabel: '500 BCE – 500 CE',
    startYear: -500,
    endYear: 499,
    mapFilterLight: 'sepia(0.19) saturate(0.92) contrast(1.0) brightness(1.0)',
    mapFilterDark: 'sepia(0.14) saturate(0.9) contrast(1.05) brightness(0.96)',
    accentHex: '#9A3412',
    summary: 'Paved imperial roads, philosophical academies, Silk Road caravans, and civic forums.',
  },
  {
    id: 'medieval',
    name: 'Medieval & Silk Road',
    rangeLabel: '500 – 1400 CE',
    startYear: 500,
    endYear: 1399,
    mapFilterLight: 'sepia(0.14) saturate(0.95) hue-rotate(-4deg)',
    mapFilterDark: 'sepia(0.1) saturate(0.94) hue-rotate(-4deg)',
    accentHex: '#0F766E',
    summary: 'Scholarly houses of wisdom, monsoon spice routes, cathedral cities, and trans-Saharan gold.',
  },
  {
    id: 'renaissance',
    name: 'Renaissance & Global Voyages',
    rangeLabel: '1400 – 1800 CE',
    startYear: 1400,
    endYear: 1799,
    mapFilterLight: 'sepia(0.08) saturate(0.98)',
    mapFilterDark: 'sepia(0.06) saturate(0.96)',
    accentHex: '#1D4ED8',
    summary: 'Oceanic cartography, printing presses, gunpowder empires, and botanical exchange.',
  },
  {
    id: 'industrial',
    name: 'Industrial & Steam',
    rangeLabel: '1800 – 1945 CE',
    startYear: 1800,
    endYear: 1944,
    mapFilterLight: 'saturate(0.82) contrast(1.03)',
    mapFilterDark: 'saturate(0.84) contrast(1.06)',
    accentHex: '#4338CA',
    summary: 'Rail networks, telegraph cables, iron bridges, rapid urbanization, and global upheaval.',
  },
  {
    id: 'modern',
    name: 'Modern & Orbital Age',
    rangeLabel: '1945 – 2026 CE',
    startYear: 1945,
    endYear: 2026,
    mapFilterLight: 'saturate(1.0) contrast(1.0)',
    mapFilterDark: 'saturate(1.02) contrast(1.04)',
    accentHex: '#1D4ED8',
    summary: 'Jet corridors, spaceflight pads, fiber-optic megacities, and planetary Earth observation.',
  },
];

interface ScaleSegment {
  sStart: number;
  sEnd: number;
  yStart: number;
  yEnd: number;
}

const SEGMENTS: ScaleSegment[] = [
  { sStart: 0, sEnd: 160, yStart: -3000, yEnd: -500 },
  { sStart: 160, sEnd: 340, yStart: -500, yEnd: 500 },
  { sStart: 340, sEnd: 540, yStart: 500, yEnd: 1400 },
  { sStart: 540, sEnd: 720, yStart: 1400, yEnd: 1800 },
  { sStart: 720, sEnd: 860, yStart: 1800, yEnd: 1945 },
  { sStart: 860, sEnd: 1000, yStart: 1945, yEnd: 2026 },
];

export function sliderToYear(sliderValue: number): number {
  const clamped = Math.max(0, Math.min(SLIDER_MAX, sliderValue));
  for (const seg of SEGMENTS) {
    if (clamped <= seg.sEnd) {
      const ratio = (clamped - seg.sStart) / (seg.sEnd - seg.sStart);
      const raw = Math.round(seg.yStart + ratio * (seg.yEnd - seg.yStart));
      return raw === 0 ? 1 : raw;
    }
  }
  return MAX_YEAR;
}

export function yearToSlider(year: number): number {
  const clamped = Math.max(MIN_YEAR, Math.min(MAX_YEAR, year));
  for (const seg of SEGMENTS) {
    if (clamped <= seg.yEnd) {
      const ratio = (clamped - seg.yStart) / (seg.yEnd - seg.yStart);
      return Math.round(seg.sStart + ratio * (seg.sEnd - seg.sStart));
    }
  }
  return SLIDER_MAX;
}

export function getEraForYear(year: number): EraDefinition {
  for (const era of ERAS) {
    if (year >= era.startYear && year <= era.endYear) {
      return era;
    }
  }
  return ERAS[ERAS.length - 1];
}

export function formatYear(year: number): string {
  if (year < 0) {
    return `${Math.abs(year)} BCE`;
  }
  if (year === 0) {
    return '1 BCE';
  }
  return `${year} CE`;
}

export function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(3)}° ${latDir}, ${Math.abs(lng).toFixed(3)}° ${lngDir}`;
}

export function getEraPresetYear(eraId: EraId): number {
  switch (eraId) {
    case 'bronze':
      return -2500;
    case 'classical':
      return -440;
    case 'medieval':
      return 1150;
    case 'renaissance':
      return 1500;
    case 'industrial':
      return 1889;
    case 'modern':
      return 1969;
  }
}
