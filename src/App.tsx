import { useCallback, useEffect, useRef, useState } from 'react';
import { PanelRightOpen } from 'lucide-react';
import { AiEngineModal } from './components/AiEngineModal';
import { ChronoMap } from './components/ChronoMap';
import { SpatialInspector } from './components/SpatialInspector';
import { TimeScrubber } from './components/TimeScrubber';
import { TopWayfinder } from './components/TopWayfinder';
import { HISTORICAL_HOTSPOTS } from './data/hotspots';
import { askEraQuestion, generateChronicle } from './services/chronicleService';
import {
  AiSettings,
  AskMessage,
  ChronicleResponse,
  HistoricalHotspot,
  NearbyRipple,
  ThemeMode,
} from './types/atlas';

const DEFAULT_HOTSPOT = HISTORICAL_HOTSPOTS[2]; // Athenian Agora & Acropolis, 440 BCE
const SETTINGS_STORAGE_KEY = 'chronoatlas_ai_settings_v1';
const THEME_STORAGE_KEY = 'chronoatlas_theme_v1';

function loadInitialSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings>;
      return {
        provider: parsed.provider ?? 'auto',
        apiKey: parsed.apiKey ?? '',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { provider: 'auto', apiKey: '' };
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [aiSettings, setAiSettings] = useState<AiSettings>(loadInitialSettings);
  const [center, setCenter] = useState({
    lat: DEFAULT_HOTSPOT.lat,
    lng: DEFAULT_HOTSPOT.lng,
  });
  const [zoom, setZoom] = useState(11);
  const [year, setYear] = useState(DEFAULT_HOTSPOT.peakYear);
  const [committedYear, setCommittedYear] = useState(DEFAULT_HOTSPOT.peakYear);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(
    DEFAULT_HOTSPOT.id
  );

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [chronicle, setChronicle] = useState<ChronicleResponse | null>(null);
  const [messages, setMessages] = useState<AskMessage[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);

  const requestCounterRef = useRef(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const loadChronicle = useCallback(
    async (
      lat: number,
      lng: number,
      targetYear: number,
      knownName?: string,
      overrideSettings?: AiSettings
    ) => {
      const reqId = ++requestCounterRef.current;
      setIsLoading(true);
      setInspectorOpen(true);
      setMessages([]);
      setCommittedYear(targetYear);

      try {
        const result = await generateChronicle({
          lat,
          lng,
          year: targetYear,
          knownName,
          aiSettings: overrideSettings ?? aiSettings,
        });
        if (requestCounterRef.current === reqId) {
          setChronicle(result);
        }
      } finally {
        if (requestCounterRef.current === reqId) {
          setIsLoading(false);
        }
      }
    },
    [aiSettings]
  );

  useEffect(() => {
    void loadChronicle(
      DEFAULT_HOTSPOT.lat,
      DEFAULT_HOTSPOT.lng,
      DEFAULT_HOTSPOT.peakYear,
      DEFAULT_HOTSPOT.modernName
    );
  }, []);

  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      setSelectedHotspotId(null);
      setCenter({ lat, lng });
      setZoom((z) => (z < 7 ? 9 : z));
      void loadChronicle(lat, lng, year);
    },
    [loadChronicle, year]
  );

  const handleHotspotSelect = useCallback(
    (hotspot: HistoricalHotspot) => {
      setSelectedHotspotId(hotspot.id);
      setCenter({ lat: hotspot.lat, lng: hotspot.lng });
      setZoom(11);
      setYear(hotspot.peakYear);
      void loadChronicle(
        hotspot.lat,
        hotspot.lng,
        hotspot.peakYear,
        hotspot.modernName
      );
    },
    [loadChronicle]
  );

  const handlePlaceSelect = useCallback(
    (lat: number, lng: number, label: string) => {
      setSelectedHotspotId(null);
      setCenter({ lat, lng });
      setZoom(11);
      void loadChronicle(lat, lng, year, label);
    },
    [loadChronicle, year]
  );

  const handleRippleSelect = useCallback(
    (ripple: NearbyRipple) => {
      setSelectedHotspotId(null);
      setCenter({ lat: ripple.lat, lng: ripple.lng });
      setZoom(12);
      void loadChronicle(ripple.lat, ripple.lng, year, ripple.name);
    },
    [loadChronicle, year]
  );

  const handleYearCommit = useCallback(
    (finalYear: number) => {
      setYear(finalYear);
      void loadChronicle(
        center.lat,
        center.lng,
        finalYear,
        chronicle?.modernName
      );
    },
    [center.lat, center.lng, chronicle?.modernName, loadChronicle]
  );

  const handleAskQuestion = useCallback(
    async (question: string) => {
      if (!chronicle) return;
      const userMsg: AskMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: question,
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsAsking(true);

      try {
        const res = await askEraQuestion(question, chronicle, aiSettings);
        const reply: AskMessage = {
          id: `h-${Date.now()}`,
          role: 'historian',
          text: res.answer,
          engineSource: res.engineSource,
        };
        setMessages((prev) => [...prev, reply]);
      } finally {
        setIsAsking(false);
      }
    },
    [aiSettings, chronicle]
  );

  const handleSaveAiSettings = (next: AiSettings) => {
    setAiSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    void loadChronicle(center.lat, center.lng, year, chronicle?.modernName, next);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ChronoMap
        center={center}
        zoom={zoom}
        year={year}
        theme={theme}
        selectedHotspotId={selectedHotspotId}
        nearbyRipples={chronicle?.nearbyRipples ?? []}
        onMapClick={handleMapClick}
        onHotspotSelect={handleHotspotSelect}
        onRippleSelect={handleRippleSelect}
      />

      <TopWayfinder
        theme={theme}
        aiSettings={aiSettings}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onSelectPlace={handlePlaceSelect}
        onSelectHotspot={handleHotspotSelect}
        onOpenAiModal={() => setAiModalOpen(true)}
      />

      {!inspectorOpen && chronicle && (
        <button
          type="button"
          onClick={() => setInspectorOpen(true)}
          className="spatial-pill tactile-btn fixed top-28 right-3 z-20 flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium sm:top-20 sm:right-4"
        >
          <PanelRightOpen className="h-3.5 w-3.5" />
          <span>Open Chronicle</span>
        </button>
      )}

      <TimeScrubber
        year={year}
        isDirty={year !== committedYear}
        isLoading={isLoading}
        onYearPreview={setYear}
        onYearCommit={handleYearCommit}
      />

      <SpatialInspector
        isOpen={inspectorOpen}
        isLoading={isLoading}
        chronicle={chronicle}
        messages={messages}
        isAsking={isAsking}
        onClose={() => setInspectorOpen(false)}
        onSelectRipple={handleRippleSelect}
        onAskQuestion={handleAskQuestion}
      />

      <AiEngineModal
        isOpen={aiModalOpen}
        settings={aiSettings}
        onClose={() => setAiModalOpen(false)}
        onSave={handleSaveAiSettings}
      />
    </main>
  );
}

export default App;
