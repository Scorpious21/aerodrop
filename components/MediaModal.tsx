'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Maximize2, Pause, Play, X } from 'lucide-react';
import { formatBytes, saveBlobToDisk, type TransferItem } from '@/lib/transfer';

interface MediaModalProps {
  item: TransferItem | null;
  onClose: () => void;
}

export function MediaModal({ item, onClose }: MediaModalProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!item?.file) {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(item.file);
    setObjectUrl(url);

    return () => {
      URL.revokeObjectURL(url);
      setObjectUrl(null);
      setIsPlaying(false);
    };
  }, [item]);

  const isVideo = Boolean(item?.mimeType.startsWith('video/'));
  const isImage = Boolean(item?.mimeType.startsWith('image/'));

  const handleTogglePlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      await el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleFullscreen = async () => {
    const el = videoRef.current;
    if (!el) return;
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen();
    }
  };

  const handleDownload = async () => {
    if (!item) return;
    await saveBlobToDisk(item.file, item.name);
  };

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg glass-panel-strong rounded-3xl overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#F1F5F9] truncate">
                  {item.name}
                </h2>
                <p className="text-[11px] text-[#94A3B8]">
                  {formatBytes(item.size)} • {item.channelsActive} ch
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="flex items-center justify-center w-11 h-11 rounded-full hover:bg-white/10 text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative bg-[#07090D] flex items-center justify-center min-h-[240px] max-h-[60vh]">
              {objectUrl && isVideo ? (
                <video
                  ref={videoRef}
                  src={objectUrl}
                  controls
                  playsInline
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  className="w-full max-h-[60vh] object-contain"
                />
              ) : objectUrl && isImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={objectUrl}
                  alt={item.name}
                  className="w-full max-h-[60vh] object-contain"
                />
              ) : (
                <p className="text-xs text-[#94A3B8] py-12 px-6 text-center">
                  Preview unavailable for this file type. Use Download to save.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                {objectUrl && isVideo && (
                  <>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl glass-panel text-xs font-medium text-[#F1F5F9] hover:bg-white/10"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-4 h-4" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" /> Play
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleFullscreen}
                      aria-label="Fullscreen"
                      className="inline-flex items-center justify-center w-11 h-11 rounded-xl glass-panel text-[#F1F5F9] hover:bg-white/10"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#38BDF8] text-[#07090D] text-xs font-semibold active:scale-95 transition-transform"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
