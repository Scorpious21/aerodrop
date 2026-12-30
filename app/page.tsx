'use client';

import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import {
  Settings,
  Upload,
  CheckCircle2,
  Trash2,
  PlayCircle,
  Zap,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import type { TransferMode } from '@/lib/mediaRules';
import {
  formatBytes,
  useTransferEngine,
  type TransferItem,
} from '@/lib/transfer';

const Radar = dynamic(() => import('@/components/Radar').then((m) => m.Radar), {
  ssr: false,
  loading: () => (
    <div className="w-[312px] h-[312px] sm:w-[360px] sm:h-[360px] flex items-center justify-center">
      <div className="w-[196px] h-[196px] rounded-full glass-panel-strong flex items-center justify-center">
        <span className="text-xs text-[#94A3B8]">Initializing radar...</span>
      </div>
    </div>
  ),
});

const MediaModal = dynamic(
  () => import('@/components/MediaModal').then((m) => m.MediaModal),
  { ssr: false }
);

const SettingsDrawer = dynamic(
  () => import('@/components/SettingsDrawer').then((m) => m.SettingsDrawer),
  { ssr: false }
);

const MODE_OPTIONS: { id: TransferMode; label: string }[] = [
  { id: 'fast', label: 'Fast' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'original', label: 'Original' },
];

export default function AeroDropPage() {
  const {
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    mode,
    setMode,
    settings,
    updateSettings,
    queue,
    activeItem,
    hotspotActive,
    showHotspotCard,
    switchToHotspot,
    enqueueFiles,
    clearCompleted,
    removeItem,
  } = useTransferEngine();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<TransferItem | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      enqueueFiles(e.dataTransfer.files);
    }
  };

  return (
    <main
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className="relative min-h-dvh flex flex-col justify-between max-w-xl mx-auto px-4 pt-4 pb-6 bg-[var(--bg-canvas)]"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-9 h-9 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8]">
            <Radio className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-[#F1F5F9] leading-none">
              AeroDrop
            </h1>
            <p className="text-[11px] text-[#94A3B8] mt-1">
              Studio AirMesh • 4-Ch Prism
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Open settings"
          className="flex items-center justify-center w-11 h-11 rounded-full glass-panel text-[#94A3B8] hover:text-[#F1F5F9] active:scale-95 transition-all"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* 3-Mode Pill Toggle */}
      <section className="mt-5 flex justify-center">
        <div
          role="tablist"
          aria-label="Transfer mode"
          className="inline-flex items-center p-1 rounded-full glass-pill"
        >
          {MODE_OPTIONS.map((option) => {
            const active = mode === option.id;
            return (
              <button
                key={option.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setMode(option.id)}
                className={`relative min-h-[44px] px-5 rounded-full text-xs font-medium transition-colors ${
                  active ? 'text-[#07090D]' : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mode-pill-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.4)]"
                  />
                )}
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pulsing Radar */}
      <section className="flex-1 flex flex-col items-center justify-center my-2">
        <Radar
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          onSelectDevice={setSelectedDeviceId}
          activeItem={activeItem}
          hotspotActive={hotspotActive}
          showHotspotCard={showHotspotCard}
          onSwitchHotspot={switchToHotspot}
          onTapPreview={(item) => setPreviewItem(item)}
        />
      </section>

      {/* Compact Bottom Drop / Queue Dock */}
      <section
        className={`glass-panel rounded-3xl p-3.5 transition-all ${
          isDragging ? 'border-[#38BDF8]/80 bg-[#38BDF8]/10' : ''
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              enqueueFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-2xl bg-[#38BDF8] text-[#07090D] text-xs font-semibold active:scale-[0.98] transition-transform"
        >
          <Upload className="w-4 h-4" />
          {isDragging ? 'Release to Drop' : 'Drop or Select Files'}
        </button>

        {queue.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-2 max-h-[180px] overflow-y-auto">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-medium text-[#94A3B8] flex items-center gap-1.5">
                <Zap className="w-3 h-3 text-[#38BDF8]" />
                Queue ({queue.length}) • {mode === 'fast' ? 'Smallest-first' : 'FIFO'}
              </span>
              {queue.some((i) => i.status === 'completed') && (
                <button
                  type="button"
                  onClick={clearCompleted}
                  className="text-[11px] text-[#94A3B8] hover:text-[#F1F5F9] transition-colors min-h-[28px] px-1"
                >
                  Clear done
                </button>
              )}
            </div>

            {queue.map((item) => (
              <div
                key={item.id}
                className="queue-row flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-[#0F141C]/70 border border-[var(--border-subtle)]"
              >
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="flex-1 min-w-0 text-left flex items-center gap-2.5"
                >
                  {item.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#2DD4BF] shrink-0" />
                  ) : (
                    <PlayCircle className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#F1F5F9] truncate">
                      {item.name}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] text-[#94A3B8] mt-0.5">
                      <span>{formatBytes(item.size)}</span>
                      <span>•</span>
                      <span
                        className={
                          item.status === 'completed'
                            ? 'text-[#2DD4BF]'
                            : item.status === 'compressing'
                              ? 'text-[#FBBF24]'
                              : 'text-[#38BDF8]'
                        }
                      >
                        {item.stageText}
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label={`Remove ${item.name}`}
                  className="flex items-center justify-center w-9 h-9 rounded-xl text-[#94A3B8] hover:text-rose-300 hover:bg-white/5 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] text-[#94A3B8]">
          <ShieldCheck className="w-3 h-3 text-[#2DD4BF]" />
          IndexedDB crash-safe resume • Zero-RAM-bloat saving
        </div>
      </section>

      <MediaModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
      />
    </main>
  );
}
