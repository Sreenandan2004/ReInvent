import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  BookOpen,
  ExternalLink,
  Eye,
  MapPin,
  MessageSquare,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatCoords, formatYear } from '../data/eras';
import { AskMessage, ChronicleResponse, NearbyRipple } from '../types/atlas';

interface SpatialInspectorProps {
  isOpen: boolean;
  isLoading: boolean;
  chronicle: ChronicleResponse | null;
  messages: AskMessage[];
  isAsking: boolean;
  onClose: () => void;
  onSelectRipple: (ripple: NearbyRipple) => void;
  onAskQuestion: (question: string) => void;
}

const SUGGESTED_QUESTIONS = [
  'What language was spoken in the streets here?',
  'What changed here 100 years later?',
  'How did trade reach this spot?',
];

export function SpatialInspector({
  isOpen,
  isLoading,
  chronicle,
  messages,
  isAsking,
  onClose,
  onSelectRipple,
  onAskQuestion,
}: SpatialInspectorProps) {
  const [question, setQuestion] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [chronicle?.placeTitle, chronicle?.year]);

  const toggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !chronicle) {
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${chronicle.placeTitle}, ${formatYear(chronicle.year)}. ${chronicle.dispatch.quote}`
    );
    utterance.rate = 0.96;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleAskSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || isAsking) return;
    setQuestion('');
    onAskQuestion(q);
  };

  const engineLabel =
    chronicle?.engineSource === 'gemini'
      ? 'Gemini 2.5 Flash'
      : chronicle?.engineSource === 'groq'
      ? 'Groq Llama 3.3'
      : 'Geo-Synthesis Engine';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 28 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
          aria-label="Historical place inspector"
          className="spatial-glass fixed right-3 bottom-[152px] left-3 z-20 flex max-h-[46vh] flex-col overflow-hidden rounded-3xl sm:right-4 sm:left-auto sm:w-[392px] lg:top-20 lg:bottom-4 lg:max-h-none"
        >
          {/* Sticky Inspector Header */}
          <div className="flex min-w-0 items-start justify-between gap-3 px-4 pt-4 pb-2.5 sm:px-5 sm:pt-5 sm:pb-3">
            <div className="min-w-0 flex-1">
              {chronicle ? (
                <>
                  <h1
                    className="font-editorial text-xl leading-tight font-semibold sm:text-2xl"
                    style={{ letterSpacing: '-0.02em' }}
                  >
                    {chronicle.placeTitle}
                  </h1>
                  <div
                    className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <span>{formatYear(chronicle.year)}</span>
                    <span>/</span>
                    <span>{formatCoords(chronicle.lat, chronicle.lng)}</span>
                  </div>
                </>
              ) : (
                <div className="h-12 w-48 animate-pulse rounded-xl bg-[var(--surface-tint)]" />
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="tactile-btn shrink-0 rounded-full p-1.5 hover:bg-[var(--surface-tint)]"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Historical Chronicle */}
          <div className="scroll-region flex-1 space-y-5 overflow-y-auto px-5 py-3">
            {isLoading && !chronicle ? (
              <div className="space-y-3 pt-2">
                <div className="h-20 animate-pulse rounded-2xl bg-[var(--surface-tint)]" />
                <div className="h-28 animate-pulse rounded-2xl bg-[var(--surface-tint)]" />
                <div className="h-24 animate-pulse rounded-2xl bg-[var(--surface-tint)]" />
              </div>
            ) : chronicle ? (
              <div className={isLoading ? 'opacity-55 transition-opacity' : ''}>
                {/* Historical Polity & Engine Tag */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="rounded-lg px-2.5 py-1 text-xs font-medium"
                    style={{
                      background: 'var(--surface-tint)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {chronicle.historicalName}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    <Sparkles className="h-3 w-3" />
                    {engineLabel}
                  </span>
                </div>

                {/* Editorial Headline */}
                <p
                  className="mb-4 text-[15px] leading-relaxed font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {chronicle.headline}
                </p>

                {/* What Stood Here */}
                <section className="mb-5">
                  <h2 className="mb-1.5 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    What stood here
                  </h2>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {chronicle.whatStoodHere}
                  </p>
                </section>

                {/* First-Person Field Dispatch */}
                <section className="spatial-solid-card mb-5 rounded-2xl p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold">
                        {chronicle.dispatch.authorRole}
                      </div>
                      <div
                        className="text-[11px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {chronicle.dispatch.dateLabel}
                      </div>
                    </div>
                    {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                      <button
                        type="button"
                        onClick={toggleSpeech}
                        aria-label={isSpeaking ? 'Stop voice narration' : 'Listen to dispatch'}
                        className="tactile-btn inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium"
                        style={{
                          background: 'var(--surface-tint)',
                          color: isSpeaking ? 'var(--accent-amber)' : 'var(--ink-primary)',
                        }}
                      >
                        {isSpeaking ? (
                          <>
                            <VolumeX className="h-3.5 w-3.5" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p className="font-editorial text-[15px] leading-relaxed italic">
                    {chronicle.dispatch.quote}
                  </p>
                </section>

                {/* Sensory Scene */}
                <section className="mb-5 space-y-2.5">
                  <h2
                    className="flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Ground-level atmosphere</span>
                  </h2>
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="font-medium">Sights: </span>
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        {chronicle.sensoryScene.sights}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium">Sounds: </span>
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        {chronicle.sensoryScene.sounds}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium">Daily life: </span>
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        {chronicle.sensoryScene.dailyLife}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Then vs Now */}
                <section className="spatial-solid-card mb-5 rounded-2xl p-3.5">
                  <h2
                    className="mb-2 flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>Then and now</span>
                  </h2>
                  <div className="space-y-2 text-xs leading-relaxed">
                    <div>
                      <span className="font-semibold" style={{ color: 'var(--accent-amber)' }}>
                        {formatYear(chronicle.year)}:
                      </span>{' '}
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        {chronicle.thenVsNow.then}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
                        Today:
                      </span>{' '}
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        {chronicle.thenVsNow.now}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Nearby Historical Ripples */}
                {chronicle.nearbyRipples.length > 0 && (
                  <section className="mb-5">
                    <h2
                      className="mb-2 flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Nearby ripples in this era</span>
                    </h2>
                    <div className="space-y-1.5">
                      {chronicle.nearbyRipples.map((ripple, idx) => (
                        <button
                          key={`${ripple.name}-${idx}`}
                          type="button"
                          onClick={() => onSelectRipple(ripple)}
                          className="tactile-btn spatial-solid-card flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:border-[var(--accent-primary)]"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold">{ripple.name}</div>
                            <div
                              className="mt-0.5 text-xs leading-snug"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {ripple.eraSignificance}
                            </div>
                          </div>
                          <span
                            className="shrink-0 text-[11px] font-medium"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {ripple.distanceNote}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Wikipedia Geographic Grounding */}
                {chronicle.wikiAnchors.length > 0 && (
                  <section className="mb-5">
                    <h2
                      className="mb-2 flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Geographic references near coordinates</span>
                    </h2>
                    <div className="space-y-1.5">
                      {chronicle.wikiAnchors.slice(0, 3).map((anchor) => (
                        <a
                          key={anchor.title}
                          href={anchor.url}
                          target="_blank"
                          rel="noreferrer"
                          className="tactile-btn flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors hover:bg-[var(--surface-tint)]"
                        >
                          <span className="truncate font-medium">{anchor.title}</span>
                          <ExternalLink
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: 'var(--ink-muted)' }}
                          />
                        </a>
                      ))}
                    </div>
                  </section>
                )}

                {/* Ask the Era Dialogue */}
                <section className="pb-2">
                  <h2
                    className="mb-2 flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Ask the historian about {formatYear(chronicle.year)}</span>
                  </h2>

                  {messages.length === 0 && (
                    <div className="mb-2.5 flex flex-wrap gap-1.5">
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => onAskQuestion(q)}
                          className="tactile-btn rounded-xl px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors hover:opacity-85"
                          style={{
                            background: 'var(--surface-tint)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}

                  {messages.length > 0 && (
                    <div className="mb-3 space-y-2">
                      {messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                            msg.role === 'user' ? 'ml-6 font-medium' : 'mr-2 spatial-solid-card'
                          }`}
                          style={
                            msg.role === 'user'
                              ? {
                                  background: 'var(--accent-primary)',
                                  color: '#ffffff',
                                }
                              : undefined
                          }
                        >
                          {msg.text}
                        </div>
                      ))}
                      {isAsking && (
                        <div
                          className="text-xs italic"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          Consulting historical sources…
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </div>
            ) : null}
          </div>

          {/* Sticky Ask Input Footer */}
          {chronicle && (
            <form
              onSubmit={handleAskSubmit}
              className="flex items-center gap-2 px-4 pt-2 pb-4"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ask about ${chronicle.placeTitle} in ${formatYear(chronicle.year)}...`}
                aria-label="Ask the AI historian a question"
                className="flex-1 rounded-xl px-3 py-2 text-xs outline-none placeholder:text-[var(--ink-muted)]"
                style={{
                  background: 'var(--surface-tint)',
                  color: 'var(--ink-primary)',
                }}
              />
              <button
                type="submit"
                disabled={isAsking || !question.trim()}
                aria-label="Send question"
                className="tactile-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white disabled:opacity-40"
                style={{ background: 'var(--accent-primary)' }}
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
