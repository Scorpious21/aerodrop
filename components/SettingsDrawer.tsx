'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { SlidersHorizontal, X, Music, Image as ImageIcon, Wifi } from 'lucide-react';
import type { ConnectionPreference, MediaRulesSettings } from '@/lib/mediaRules';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: MediaRulesSettings;
  onChange: (next: MediaRulesSettings) => void;
}

const CONNECTION_OPTIONS: { value: ConnectionPreference; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'lan', label: 'LAN' },
  { value: 'hotspot', label: 'Hotspot' },
];

export function SettingsDrawer({
  open,
  onClose,
  settings,
  onChange,
}: SettingsDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md glass-panel-strong rounded-t-3xl sm:rounded-3xl p-5 border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-cyan-400/15 text-cyan-300">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Conversion Rules
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Single-pass with isSmallerWin() guard
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex items-center justify-center w-11 h-11 rounded-full hover:bg-white/10 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Toggle: Videos -> MP3 */}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    convertVideosToMp3: !settings.convertVideosToMp3,
                  })
                }
                className="w-full min-h-[56px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl glass-panel hover:bg-white/[0.07] transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <Music className="w-4 h-4 text-cyan-300" />
                  <div>
                    <p className="text-xs font-medium text-white">
                      All Videos → MP3
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Extract audio track only
                    </p>
                  </div>
                </div>
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.convertVideosToMp3 ? 'bg-cyan-400' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-[#050505] transition-transform ${
                      settings.convertVideosToMp3 ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>

              {/* Toggle: Photos -> JPG */}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    convertPhotosToJpg: !settings.convertPhotosToJpg,
                  })
                }
                className="w-full min-h-[56px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl glass-panel hover:bg-white/[0.07] transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <ImageIcon className="w-4 h-4 text-blue-300" />
                  <div>
                    <p className="text-xs font-medium text-white">
                      All Photos → JPG
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Universal compatibility export
                    </p>
                  </div>
                </div>
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.convertPhotosToJpg ? 'bg-cyan-400' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-[#050505] transition-transform ${
                      settings.convertPhotosToJpg ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>

              {/* Quality Slider */}
              <div className="px-3.5 py-3 rounded-2xl glass-panel">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-white">Output Quality</span>
                  <span className="text-cyan-300 font-semibold tabular-nums">
                    {Math.round(settings.quality * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1}
                  step={0.02}
                  value={settings.quality}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      quality: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cyan-400 cursor-pointer h-2"
                />
              </div>

              {/* Connection Preference */}
              <div className="px-3.5 py-3 rounded-2xl glass-panel">
                <div className="flex items-center gap-2 text-xs font-medium text-white mb-2.5">
                  <Wifi className="w-3.5 h-3.5 text-cyan-300" />
                  Connection Preference
                </div>
                <div className="grid grid-cols-3 gap-1.5 bg-black/40 p-1 rounded-xl border border-white/[0.06]">
                  {CONNECTION_OPTIONS.map((opt) => {
                    const active = settings.connectionPreference === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...settings,
                            connectionPreference: opt.value,
                          })
                        }
                        className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white/12 text-white border border-white/10'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
