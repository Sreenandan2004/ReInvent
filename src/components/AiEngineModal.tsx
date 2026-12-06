import { FormEvent, useState } from 'react';
import { KeyRound, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AiProviderPreference, AiSettings } from '../types/atlas';

interface AiEngineModalProps {
  isOpen: boolean;
  settings: AiSettings;
  onClose: () => void;
  onSave: (next: AiSettings) => void;
}

export function AiEngineModal({
  isOpen,
  settings,
  onClose,
  onSave,
}: AiEngineModalProps) {
  const [provider, setProvider] = useState<AiProviderPreference>(settings.provider);
  const [apiKey, setApiKey] = useState(settings.apiKey);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onSave({ provider, apiKey: apiKey.trim() });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
            onClick={(e) => e.stopPropagation()}
            className="spatial-glass w-full max-w-md rounded-3xl p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-modal-title"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                <h2 id="ai-modal-title" className="text-base font-semibold">
                  AI Historian Engine
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI settings"
                className="tactile-btn rounded-full p-1.5 hover:bg-[var(--surface-tint)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p
              className="mb-4 text-xs leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              ChronoAtlas uses a hybrid spatial engine: hosted Vercel deployments run live Gemini
              or Groq AI automatically when configured, and always fall back gracefully to live
              Wikipedia GeoSearch + regional synthesis if no key is active.
            </p>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium">Engine Mode</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['auto', 'Auto (Server / Key)'],
                      ['gemini', 'Gemini 2.5 Flash'],
                      ['groq', 'Groq Llama 3.3'],
                      ['keyless', 'Keyless Geo-Synthesis'],
                    ] as Array<[AiProviderPreference, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setProvider(id)}
                      className="tactile-btn rounded-xl px-3 py-2 text-left text-xs font-medium"
                      style={{
                        background:
                          provider === id ? 'var(--accent-primary)' : 'var(--surface-tint)',
                        color: provider === id ? '#ffffff' : 'var(--ink-primary)',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {provider !== 'keyless' && (
                <div>
                  <label
                    htmlFor="ai-key-input"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-medium"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Optional Browser API Key (stored locally only)</span>
                  </label>
                  <input
                    id="ai-key-input"
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Paste free Gemini (AIza...) or Groq (gsk_...) key"
                    className="w-full rounded-xl px-3 py-2 text-xs outline-none placeholder:text-[var(--ink-muted)]"
                    style={{
                      background: 'var(--surface-tint)',
                      color: 'var(--ink-primary)',
                    }}
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="tactile-btn rounded-xl px-3.5 py-2 text-xs font-medium hover:bg-[var(--surface-tint)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="tactile-btn rounded-xl px-4 py-2 text-xs font-medium text-white"
                  style={{ background: 'var(--accent-primary)' }}
                >
                  Save Engine Settings
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
