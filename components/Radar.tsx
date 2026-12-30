'use client';

import { motion, AnimatePresence } from 'framer-motion';
import {
  Laptop,
  Monitor,
  Smartphone,
  Tablet,
  Wifi,
  Zap,
  ArrowUpRight,
} from 'lucide-react';
import type { StudioDevice, TransferItem } from '@/lib/transfer';

interface RadarProps {
  devices: StudioDevice[];
  selectedDeviceId: string | null;
  onSelectDevice: (id: string) => void;
  activeItem: TransferItem | null;
  hotspotActive: boolean;
  showHotspotCard: boolean;
  onSwitchHotspot: () => void;
  onTapPreview: (item: TransferItem) => void;
}

const RADIUS = 88;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function DeviceIcon({ kind }: { kind: StudioDevice['kind'] }) {
  switch (kind) {
    case 'mac':
      return <Laptop className="w-5 h-5" />;
    case 'iphone':
      return <Smartphone className="w-5 h-5" />;
    case 'ipad':
      return <Tablet className="w-5 h-5" />;
    case 'display':
      return <Monitor className="w-5 h-5" />;
  }
}

export function Radar({
  devices,
  selectedDeviceId,
  onSelectDevice,
  activeItem,
  hotspotActive,
  showHotspotCard,
  onSwitchHotspot,
  onTapPreview,
}: RadarProps) {
  const progress = activeItem ? activeItem.progress : 0;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress / 100);
  const isCompleted = activeItem?.status === 'completed';

  const statusHeadline = activeItem
    ? activeItem.stageText
    : devices.length === 0
      ? 'Scanning...'
      : hotspotActive
        ? 'Hotspot Ready'
        : 'Ready to Drop';

  const statusSub = activeItem
    ? activeItem.name
    : devices.length === 0
      ? 'No peers connected yet'
      : `${devices.length} peer${devices.length === 1 ? '' : 's'} connected`;

  const ringStrokeColor = isCompleted
    ? 'var(--accent-success)'
    : activeItem?.status === 'compressing'
      ? 'var(--accent-warn)'
      : 'var(--accent-primary)';

  return (
    <div className="relative flex flex-col items-center justify-center w-full select-none py-4">
      <div className="relative flex items-center justify-center w-[312px] h-[312px] sm:w-[360px] sm:h-[360px]">
        <div
          className="absolute inset-12 rounded-full blur-3xl animate-subtle-glow pointer-events-none"
          style={{ background: 'rgba(56, 189, 248, 0.14)' }}
          aria-hidden="true"
        />

        <div className="absolute inset-0 rounded-full border border-[var(--border-subtle)] pointer-events-none" />
        <div className="absolute inset-9 rounded-full border border-[var(--border-subtle)] pointer-events-none" />
        <div className="absolute inset-[72px] rounded-full border border-[var(--border-subtle)] pointer-events-none" />

        <div
          className="absolute inset-8 rounded-full border border-[#38BDF8]/30 animate-radar-pulse pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-8 rounded-full border border-[#38BDF8]/20 animate-radar-pulse-delay-1 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-8 rounded-full border border-[#38BDF8]/15 animate-radar-pulse-delay-2 pointer-events-none"
          aria-hidden="true"
        />

        {/* Orbiting real/signaled peer avatars (empty when no peers connected) */}
        {devices.map((device) => {
          const isSelected = device.id === selectedDeviceId;
          const angleRad = (device.angleDeg * Math.PI) / 180;
          const orbitPercent = 44 * device.distanceFactor;
          const x = 50 + Math.cos(angleRad) * orbitPercent;
          const y = 50 + Math.sin(angleRad) * orbitPercent;

          return (
            <motion.button
              key={device.id}
              type="button"
              onClick={() => onSelectDevice(device.id)}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              aria-label={`Select ${device.name}`}
              className="absolute z-20 flex flex-col items-center justify-center min-w-[56px] min-h-[56px] rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <span
                className={`flex items-center justify-center w-12 h-12 rounded-full glass-panel transition-all ${
                  isSelected
                    ? 'border-[#38BDF8]/80 bg-[#38BDF8]/15 text-[#F1F5F9] shadow-[0_0_24px_rgba(56,189,248,0.35)]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <DeviceIcon kind={device.kind} />
              </span>
              <span className="mt-1 text-[10px] font-medium whitespace-nowrap px-1.5 py-0.5 rounded-full bg-[#0F141C]/90 text-[#F1F5F9] border border-[var(--border-subtle)]">
                {device.name.split(' ')[0]}
              </span>
            </motion.button>
          );
        })}

        {/* Central glowing circular SVG progress ring */}
        <button
          type="button"
          onClick={() => {
            if (isCompleted && activeItem) onTapPreview(activeItem);
          }}
          className={`relative z-10 flex items-center justify-center w-[196px] h-[196px] rounded-full glass-panel-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
            isCompleted ? 'cursor-pointer hover:border-[#2DD4BF]/50' : 'cursor-default'
          }`}
          aria-label={isCompleted ? 'Tap to preview transferred file' : statusHeadline}
        >
          <svg
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            viewBox="0 0 196 196"
          >
            <circle
              cx="98"
              cy="98"
              r={RADIUS}
              fill="none"
              stroke="rgba(148,163,184,0.14)"
              strokeWidth="4"
            />
            <circle
              cx="98"
              cy="98"
              r={RADIUS}
              fill="none"
              stroke={ringStrokeColor}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={activeItem ? strokeDashoffset : CIRCUMFERENCE * 0.88}
              className="transition-[stroke-dashoffset] duration-150 ease-out"
              style={{
                filter: `drop-shadow(0 0 10px ${ringStrokeColor})`,
              }}
            />
          </svg>

          <div className="flex flex-col items-center justify-center px-5 text-center">
            <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#38BDF8] mb-1.5">
              {hotspotActive ? (
                <>
                  <Zap className="w-3 h-3" /> Hotspot
                </>
              ) : (
                <>
                  <Wifi className="w-3 h-3" /> AirMesh
                </>
              )}
            </span>

            <span className="text-lg font-semibold tracking-tight text-[#F1F5F9] leading-tight">
              {statusHeadline}
            </span>

            <span className="mt-1 text-xs text-[#94A3B8] truncate max-w-[140px]">
              {statusSub}
            </span>

            {isCompleted && (
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#2DD4BF]">
                Tap to preview <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </button>
      </div>

      {/* Hotspot Switch Card (< 10 MB/s on > 100 MB files) */}
      <AnimatePresence>
        {showHotspotCard && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="mt-2 w-full max-w-sm glass-panel-strong rounded-2xl p-3.5 border border-[#FBBF24]/30"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 flex items-center justify-center w-9 h-9 rounded-xl bg-[#FBBF24]/15 text-[#FBBF24] shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F1F5F9]">
                    Slow LAN detected (&lt; 10 MB/s)
                  </p>
                  <p className="text-[11px] text-[#94A3B8] leading-snug mt-0.5">
                    Large file (&gt; 100 MB). Switch to Direct Hotspot to resume from exact offset.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSwitchHotspot}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#38BDF8] text-[#07090D] text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-transform"
              >
                Switch
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
