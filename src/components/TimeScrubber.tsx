import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RefreshCw } from 'lucide-react';
import {
  ERAS,
  SLIDER_MAX,
  formatYear,
  getEraForYear,
  getEraPresetYear,
  sliderToYear,
  yearToSlider,
} from '../data/eras';

interface TimeScrubberProps {
  year: number;
  isDirty: boolean;
  isLoading: boolean;
  onYearPreview: (nextYear: number) => void;
  onYearCommit: (finalYear: number) => void;
}

export function TimeScrubber({
  year,
  isDirty,
  isLoading,
  onYearPreview,
  onYearCommit,
}: TimeScrubberProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const sliderPos = yearToSlider(year);
  const pct = (sliderPos / SLIDER_MAX) * 100;
  const activeEra = getEraForYear(year);

  // Smooth time-lapse playback through centuries
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      onYearPreview(year >= 2026 ? -3000 : Math.min(2026, year + 45));
    }, 260);
    return () => window.clearInterval(timer);
  }, [isPlaying, year, onYearPreview]);

  const computeYearFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return year;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return sliderToYear(Math.round(ratio * SLIDER_MAX));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsPlaying(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    onYearPreview(computeYearFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    onYearPreview(computeYearFromClientX(e.clientX));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    const finalYear = computeYearFromClientX(e.clientX);
    onYearPreview(finalYear);
    onYearCommit(finalYear);
  };

  const handleStep = (delta: number) => {
    setIsPlaying(false);
    const raw = year + delta;
    const clamped = Math.max(-3000, Math.min(2026, raw === 0 ? (delta > 0 ? 1 : -1) : raw));
    onYearPreview(clamped);
    onYearCommit(clamped);
  };

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-20 flex justify-center lg:right-[424px]">
      <div className="spatial-glass pointer-events-auto w-full max-w-3xl rounded-3xl px-4 py-3 sm:px-5">
        {/* Top Row: Year Readout + Era + Step Controls */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span
              className="tabular-nums text-xl font-semibold tracking-tight sm:text-2xl"
              style={{ letterSpacing: '-0.02em' }}
            >
              {formatYear(year)}
            </span>
            <span
              className="text-xs font-medium"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {activeEra.name}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStep(-100)}
              className="tactile-btn rounded-xl px-2 py-1 text-xs font-medium hover:bg-[var(--surface-tint)]"
              style={{ color: 'var(--ink-secondary)' }}
              title="Step back 100 years"
            >
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <ChevronLeft className="h-3.5 w-3.5" />
                100y
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isPlaying) {
                  setIsPlaying(false);
                  onYearCommit(year);
                } else {
                  setIsPlaying(true);
                }
              }}
              aria-label={isPlaying ? 'Pause time-lapse' : 'Play time-lapse'}
              className="tactile-btn flex h-7 w-7 items-center justify-center rounded-xl"
              style={{ background: 'var(--surface-tint)' }}
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleStep(100)}
              className="tactile-btn rounded-xl px-2 py-1 text-xs font-medium hover:bg-[var(--surface-tint)]"
              style={{ color: 'var(--ink-secondary)' }}
              title="Step forward 100 years"
            >
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                100y
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>

            {isDirty && (
              <button
                type="button"
                onClick={() => onYearCommit(year)}
                disabled={isLoading}
                className="tactile-btn ml-1 inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                style={{ background: 'var(--accent-primary)' }}
              >
                <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Explore {formatYear(year)}</span>
              </button>
            )}
          </div>
        </div>

        {/* 1:1 Pointer-Captured Scrubbing Ruler */}
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Historical time scrubber from 3000 BCE to 2026 CE"
          aria-valuemin={-3000}
          aria-valuemax={2026}
          aria-valuenow={year}
          aria-valuetext={formatYear(year)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') handleStep(-25);
            if (e.key === 'ArrowRight') handleStep(25);
          }}
          className="relative flex h-9 cursor-ew-resize touch-none select-none items-center"
        >
          {/* Track Base */}
          <div
            className="relative h-2 w-full overflow-hidden rounded-full"
            style={{ background: 'var(--surface-tint)' }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${pct}%`,
                background: 'var(--accent-primary)',
                opacity: 0.78,
              }}
            />
          </div>

          {/* Precision Tick Marks */}
          <div className="pointer-events-none absolute inset-x-0 flex justify-between px-0.5">
            {Array.from({ length: 25 }).map((_, i) => (
              <span
                key={i}
                className="block w-px rounded-full"
                style={{
                  height: i % 4 === 0 ? '14px' : '8px',
                  background:
                    themeTickOpacity(i),
                }}
              />
            ))}
          </div>

          {/* Interactive Thumb */}
          <div
            className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${pct}%` }}
          >
            <div
              className={`h-5 w-5 rounded-full border-2 border-white shadow-md transition-transform ${
                isDragging ? 'scale-125' : 'scale-100'
              }`}
              style={{ background: 'var(--accent-primary)' }}
            />
          </div>
        </div>

        {/* Era Quick-Select Strip */}
        <div className="no-scrollbar mt-1.5 flex items-center justify-between gap-1 overflow-x-auto pb-0.5">
          {ERAS.map((era) => {
            const isCurrent = era.id === activeEra.id;
            const shortLabel =
              era.id === 'classical'
                ? 'Classical'
                : era.name.split(' & ')[0];
            return (
              <button
                key={era.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  const target = getEraPresetYear(era.id);
                  onYearPreview(target);
                  onYearCommit(target);
                }}
                className="tactile-btn shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors"
                style={{
                  background: isCurrent ? 'var(--surface-tint)' : 'transparent',
                  color: isCurrent ? 'var(--accent-primary)' : 'var(--ink-muted)',
                }}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function themeTickOpacity(index: number): string {
  return index % 4 === 0 ? 'rgba(100, 116, 139, 0.45)' : 'rgba(100, 116, 139, 0.22)';
}
