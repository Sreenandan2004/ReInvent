import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Compass,
  MapPin,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatYear } from '../data/eras';
import { HISTORICAL_HOTSPOTS } from '../data/hotspots';
import { PlaceSearchResult, searchPlaces } from '../services/geoService';
import { AiSettings, HistoricalHotspot, ThemeMode } from '../types/atlas';

interface TopWayfinderProps {
  theme: ThemeMode;
  aiSettings: AiSettings;
  onToggleTheme: () => void;
  onSelectPlace: (lat: number, lng: number, label: string) => void;
  onSelectHotspot: (hotspot: HistoricalHotspot) => void;
  onOpenAiModal: () => void;
}

export function TopWayfinder({
  theme,
  aiSettings,
  onToggleTheme,
  onSelectPlace,
  onSelectHotspot,
  onOpenAiModal,
}: TopWayfinderProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showTours, setShowTours] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
        setShowTours(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setIsSearching(true);
    setShowTours(false);
    try {
      const hits = await searchPlaces(query);
      setResults(hits);
      setShowDropdown(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handlePickResult = (place: PlaceSearchResult) => {
    setQuery(place.name);
    setShowDropdown(false);
    onSelectPlace(place.lat, place.lng, place.displayName);
  };

  const hasCustomKey = Boolean(aiSettings.apiKey.trim());
  const aiStatusLabel =
    aiSettings.provider === 'keyless'
      ? 'Geo-Synthesis'
      : hasCustomKey
      ? aiSettings.provider === 'groq' || aiSettings.apiKey.trim().startsWith('gsk_')
        ? 'Groq Live'
        : 'Gemini Live'
      : 'Hybrid AI';

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed top-3 right-3 left-3 z-30 flex flex-wrap items-start justify-between gap-2 sm:top-4 sm:right-4 sm:left-4 sm:gap-3"
    >
      {/* Brand + Search Cluster */}
      <div className="pointer-events-auto relative flex w-full min-w-0 max-w-xl flex-col gap-2 sm:w-auto sm:min-w-[450px]">
        <div className="spatial-pill flex min-w-0 items-center gap-1.5 rounded-2xl p-1.5 pl-2.5 sm:gap-2 sm:pl-3">
          <div className="flex shrink-0 items-center gap-2 pr-1">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-xl text-white"
              style={{ background: 'var(--accent-primary)' }}
            >
              <Compass className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className="hidden text-[15px] font-semibold tracking-tight sm:inline">
              ChronoAtlas
            </span>
          </div>

          <form onSubmit={handleSubmit} className="relative flex min-w-0 flex-1 items-center">
            <Search
              className="pointer-events-none absolute left-2.5 h-4 w-4"
              style={{ color: 'var(--ink-muted)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => results.length > 0 && setShowDropdown(true)}
              placeholder="Search city, ruin, or river..."
              aria-label="Search any place on Earth"
              className="w-full min-w-0 rounded-xl py-2 pr-8 pl-8 text-sm outline-none placeholder:text-[var(--ink-muted)]"
              style={{
                background: 'var(--surface-tint)',
                color: 'var(--ink-primary)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setShowDropdown(false);
                }}
                aria-label="Clear search"
                className="tactile-btn absolute right-2 rounded-full p-1 hover:opacity-80"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSearching || !query.trim()}
            className="tactile-btn rounded-xl px-3 py-2 text-xs font-medium text-white disabled:opacity-45"
            style={{ background: 'var(--accent-primary)' }}
          >
            {isSearching ? 'Locating…' : 'Go'}
          </button>
        </div>

        {/* Search Results Dropdown */}
        <AnimatePresence>
          {showDropdown && results.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.25 }}
              className="spatial-glass overflow-hidden rounded-2xl p-1.5"
            >
              {results.map((item, idx) => (
                <button
                  key={`${item.lat}-${item.lng}-${idx}`}
                  type="button"
                  onClick={() => handlePickResult(item)}
                  className="tactile-btn flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--surface-tint)]"
                >
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: 'var(--accent-primary)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{item.name}</div>
                    <div
                      className="truncate text-xs"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {item.displayName}
                    </div>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right Utility Controls */}
      <div className="pointer-events-auto relative flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setShowTours((v) => !v);
            setShowDropdown(false);
          }}
          className="spatial-pill tactile-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium"
        >
          <Compass className="h-3.5 w-3.5" style={{ color: 'var(--accent-amber)' }} />
          <span>Historical Jumps</span>
        </button>

        <button
          type="button"
          onClick={onOpenAiModal}
          className="spatial-pill tactile-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium"
          title="Configure AI Historian Engine"
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
          <span>{aiStatusLabel}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} map theme`}
          className="spatial-pill tactile-btn flex h-9 w-9 items-center justify-center rounded-full"
        >
          {theme === 'light' ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
        </button>

        {/* Curated Historical Jumps Popover */}
        <AnimatePresence>
          {showTours && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
              className="spatial-glass absolute top-12 right-0 z-40 w-[330px] origin-top-right rounded-2xl p-2"
            >
              <div className="flex items-center justify-between px-2.5 pt-1 pb-2">
                <span className="text-xs font-semibold">
                  Jump to a Historical Nexus
                </span>
                <button
                  type="button"
                  onClick={() => setShowTours(false)}
                  aria-label="Close historical jumps"
                  className="rounded-full p-1 hover:bg-[var(--surface-tint)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="scroll-region max-h-[340px] space-y-1 overflow-y-auto px-0.5 py-1">
                {HISTORICAL_HOTSPOTS.map((spot) => (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => {
                      setShowTours(false);
                      onSelectHotspot(spot);
                    }}
                    className="tactile-btn flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--surface-tint)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{spot.title}</div>
                      <div
                        className="truncate text-xs"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {spot.region}
                      </div>
                    </div>
                    <span
                      className="tabular-nums shrink-0 rounded-lg px-2 py-0.5 text-xs font-medium"
                      style={{
                        background: 'var(--surface-tint)',
                        color: 'var(--accent-amber)',
                      }}
                    >
                      {formatYear(spot.peakYear)}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
