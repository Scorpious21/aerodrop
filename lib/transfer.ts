'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { compressMediaFile } from './compress';
import {
  DEFAULT_MEDIA_RULES,
  loadMediaRules,
  saveMediaRules,
  type MediaRulesSettings,
  type TransferMode,
} from './mediaRules';

export interface StudioDevice {
  id: string;
  name: string;
  kind: 'mac' | 'iphone' | 'ipad' | 'display';
  angleDeg: number;
  distanceFactor: number;
  signalMbps: number;
  online: boolean;
}

export type TransferStatus =
  | 'queued'
  | 'compressing'
  | 'waiting-peer'
  | 'transferring'
  | 'paused'
  | 'completed'
  | 'error';

export interface TransferItem {
  id: string;
  file: File;
  name: string;
  mimeType: string;
  originalBytes: number;
  size: number;
  savedBytes: number;
  status: TransferStatus;
  progress: number;
  speedMBps: number;
  completedChunks: number;
  totalChunks: number;
  channelsActive: number;
  stageText: string;
  targetDeviceId: string | null;
  resumedFromOffset: number;
  savedViaFilePicker: boolean;
}

export interface TransferCheckpoint {
  fileId: string;
  size: number;
  completedChunks: number[];
  updatedAt: number;
}

interface RangeTask {
  start: number;
  end: number; // inclusive chunk index
}

const DB_NAME = 'aerodrop_resume_db';
const STORE_NAME = 'checkpoints';
const CHUNK_THRESHOLD_BYTES = 20 * 1024 * 1024; // 20 MB
const DEFAULT_CHUNK_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
const PARALLEL_CHANNELS = 4;

/* -------------------------------------------------------------------------- */
/* IndexedDB Crash-Safe Checkpoint Helpers (SSR-guarded)                      */
/* -------------------------------------------------------------------------- */

function openCheckpointDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'fileId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveCheckpoint(checkpoint: TransferCheckpoint): Promise<void> {
  const db = await openCheckpointDB();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(checkpoint);
  } catch {
    // Non-fatal in restricted storage environments
  }
}

async function loadCheckpoint(fileId: string): Promise<TransferCheckpoint | null> {
  const db = await openCheckpointDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(fileId);
      req.onsuccess = () => resolve((req.result as TransferCheckpoint) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function deleteCheckpoint(fileId: string): Promise<void> {
  const db = await openCheckpointDB();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(fileId);
  } catch {
    // Non-fatal
  }
}

/* -------------------------------------------------------------------------- */
/* Prism-Style Parallel Work-Stealing Scheduler                               */
/* -------------------------------------------------------------------------- */

function createInitialRanges(totalChunks: number, workers: number): RangeTask[] {
  const ranges: RangeTask[] = [];
  const activeWorkers = Math.max(1, Math.min(workers, totalChunks));
  const perWorker = Math.ceil(totalChunks / activeWorkers);
  for (let i = 0; i < activeWorkers; i++) {
    const start = i * perWorker;
    const end = Math.min(totalChunks - 1, start + perWorker - 1);
    if (start <= end) {
      ranges.push({ start, end });
    }
  }
  return ranges;
}

/**
 * When a DataChannel finishes its range early, it steals half of the largest
 * remaining range so all 4 channels saturate the link evenly.
 */
function stealWorkFromLargestRange(ranges: RangeTask[]): RangeTask | null {
  let largestIdx = -1;
  let largestSpan = 1;

  for (let i = 0; i < ranges.length; i++) {
    const span = ranges[i].end - ranges[i].start + 1;
    if (span > largestSpan) {
      largestSpan = span;
      largestIdx = i;
    }
  }

  if (largestIdx === -1) return null;

  const target = ranges[largestIdx];
  const mid = target.start + Math.floor((target.end - target.start) / 2);
  const stolen: RangeTask = { start: mid + 1, end: target.end };
  target.end = mid;
  return stolen;
}

/* -------------------------------------------------------------------------- */
/* Zero-RAM-Bloat Saving (File System Access API with Blob fallback)          */
/* -------------------------------------------------------------------------- */

export async function saveBlobToDisk(blob: Blob, filename: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const pickerWindow = window as Window & {
    showSaveFilePicker?: (options?: {
      suggestedName?: string;
    }) => Promise<{
      createWritable: () => Promise<{
        write: (data: Blob) => Promise<void>;
        close: () => Promise<void>;
      }>;
    }>;
  };

  if (typeof pickerWindow.showSaveFilePicker === 'function') {
    try {
      const handle = await pickerWindow.showSaveFilePicker({
        suggestedName: filename,
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch {
      // User cancelled picker or API restricted; fall back to Blob URL download
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return false;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

/* -------------------------------------------------------------------------- */
/* Main Hook: useTransferEngine() (Zero Demo / Zero Mock Data)                */
/* -------------------------------------------------------------------------- */

export function useTransferEngine() {
  const [devices, setDevices] = useState<StudioDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [mode, setMode] = useState<TransferMode>('fast');
  const [settings, setSettings] = useState<MediaRulesSettings>(DEFAULT_MEDIA_RULES);
  const [queue, setQueue] = useState<TransferItem[]>([]);
  const [hotspotActive, setHotspotActive] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);
  const [peerConnected, setPeerConnected] = useState(false);

  const dataChannelsRef = useRef<RTCDataChannel[]>([]);
  const activeRunRef = useRef(false);

  // Hydrate persisted rules safely after mount
  useEffect(() => {
    setSettings(loadMediaRules());
  }, []);

  const updateSettings = useCallback((next: MediaRulesSettings) => {
    setSettings(next);
    saveMediaRules(next);
  }, []);

  const clearCompleted = useCallback(() => {
    setQueue((prev) => prev.filter((item) => item.status !== 'completed'));
  }, []);

  const removeItem = useCallback((id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
    void deleteCheckpoint(id);
  }, []);

  /**
   * Registers an externally signaled WebRTC peer and its DataChannels.
   * No peers exist until signaling delivers one.
   */
  const registerPeer = useCallback(
    (peer: StudioDevice, channels: RTCDataChannel[]) => {
      dataChannelsRef.current = channels;
      setDevices((prev) => {
        const exists = prev.some((d) => d.id === peer.id);
        return exists
          ? prev.map((d) => (d.id === peer.id ? peer : d))
          : [...prev, peer];
      });
      setSelectedDeviceId((prev) => prev ?? peer.id);
      setPeerConnected(channels.length > 0);
    },
    []
  );

  const sendOverDataChannels = useCallback(
    async (item: TransferItem, payload: Blob) => {
      const openChannels = dataChannelsRef.current.filter(
        (ch) => ch.readyState === 'open'
      );

      if (openChannels.length === 0) {
        setQueue((prev) =>
          prev.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  status: 'waiting-peer',
                  stageText: 'Waiting for peer',
                }
              : entry
          )
        );
        return;
      }

      const chunkBytes =
        payload.size > CHUNK_THRESHOLD_BYTES ? DEFAULT_CHUNK_BYTES : 512 * 1024;
      const totalChunks = Math.max(1, Math.ceil(payload.size / chunkBytes));
      const existingCheckpoint = await loadCheckpoint(item.id);
      const completedSet = new Set<number>(
        existingCheckpoint?.size === payload.size
          ? existingCheckpoint.completedChunks
          : []
      );

      const ranges = createInitialRanges(totalChunks, openChannels.length);
      const startedAt = performance.now();

      for (let idx = 0; idx < openChannels.length; idx++) {
        const channel = openChannels[idx];
        let range: RangeTask | null = ranges[idx] ?? null;

        while (range) {
          for (let chunkIdx = range.start; chunkIdx <= range.end; chunkIdx++) {
            if (completedSet.has(chunkIdx)) continue;
            const startByte = chunkIdx * chunkBytes;
            const endByte = Math.min(payload.size, startByte + chunkBytes);
            const buffer = await payload.slice(startByte, endByte).arrayBuffer();
            channel.send(buffer);
            completedSet.add(chunkIdx);

            const elapsedSec = Math.max(0.05, (performance.now() - startedAt) / 1000);
            const sentBytes = Math.min(payload.size, completedSet.size * chunkBytes);
            const speedMBps = Number((sentBytes / (1024 * 1024) / elapsedSec).toFixed(1));
            const pct = Math.min(99, Math.round((completedSet.size / totalChunks) * 100));

            setQueue((prev) =>
              prev.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      status: 'transferring',
                      progress: pct,
                      speedMBps,
                      completedChunks: completedSet.size,
                      totalChunks,
                      channelsActive: openChannels.length,
                      stageText: `${speedMBps.toFixed(1)} MB/s`,
                    }
                  : entry
              )
            );

            await saveCheckpoint({
              fileId: item.id,
              size: payload.size,
              completedChunks: Array.from(completedSet),
              updatedAt: Date.now(),
            });
          }

          range = stealWorkFromLargestRange(ranges);
        }
      }

      await deleteCheckpoint(item.id);
      setQueue((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? {
                ...entry,
                status: 'completed',
                progress: 100,
                completedChunks: totalChunks,
                totalChunks,
                stageText: 'Tap to preview',
              }
            : entry
        )
      );
    },
    []
  );

  const processQueue = useCallback(
    async (items: TransferItem[]) => {
      if (activeRunRef.current || items.length === 0) return;
      activeRunRef.current = true;
      setIsTransferring(true);

      // Smallest-First Queue in Fast mode
      const ordered =
        mode === 'fast'
          ? [...items].sort((a, b) => a.size - b.size)
          : [...items];

      for (const item of ordered) {
        let payload: Blob = item.file;

        if (mode !== 'original') {
          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? { ...entry, status: 'compressing', stageText: 'Compressing 0%' }
                : entry
            )
          );

          const outcome = await compressMediaFile(
            item.file,
            mode,
            settings,
            (percent) => {
              setQueue((prev) =>
                prev.map((entry) =>
                  entry.id === item.id
                    ? {
                        ...entry,
                        status: 'compressing',
                        progress: Math.round(percent * 0.25),
                        stageText: `Compressing ${Math.round(percent)}%`,
                      }
                    : entry
                )
              );
            }
          );

          payload = outcome.blob;

          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    name: outcome.name,
                    size: outcome.outputBytes,
                    savedBytes: outcome.savedBytes,
                  }
                : entry
            )
          );
        }

        await sendOverDataChannels(item, payload);
      }

      activeRunRef.current = false;
      setIsTransferring(false);
    },
    [mode, sendOverDataChannels, settings]
  );

  const enqueueFiles = useCallback(
    (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      if (fileArray.length === 0) return;

      const created: TransferItem[] = fileArray.map((file, idx) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${idx}`,
        file,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        originalBytes: file.size,
        size: file.size,
        savedBytes: 0,
        status: 'queued',
        progress: 0,
        speedMBps: 0,
        completedChunks: 0,
        totalChunks: Math.max(1, Math.ceil(file.size / DEFAULT_CHUNK_BYTES)),
        channelsActive: file.size > CHUNK_THRESHOLD_BYTES ? PARALLEL_CHANNELS : 1,
        stageText: 'Queued',
        targetDeviceId: selectedDeviceId,
        resumedFromOffset: 0,
        savedViaFilePicker: false,
      }));

      setQueue((prev) => {
        const merged = [...prev, ...created];
        return mode === 'fast'
          ? merged.sort((a, b) => a.size - b.size)
          : merged;
      });

      void processQueue(created);
    },
    [mode, processQueue, selectedDeviceId]
  );

  const switchToHotspot = useCallback(() => {
    setHotspotActive(true);
    setSettings((prev) => {
      const updated = { ...prev, connectionPreference: 'hotspot' as const };
      saveMediaRules(updated);
      return updated;
    });
  }, []);

  const activeItem = useMemo(() => {
    return (
      queue.find(
        (i) =>
          i.status === 'compressing' ||
          i.status === 'transferring' ||
          i.status === 'waiting-peer'
      ) ??
      queue.find((i) => i.status === 'completed') ??
      null
    );
  }, [queue]);

  const showHotspotCard = useMemo(() => {
    if (hotspotActive) return false;
    return queue.some(
      (item) =>
        item.status === 'transferring' &&
        item.size > 100 * 1024 * 1024 &&
        item.speedMBps > 0 &&
        item.speedMBps < 10
    );
  }, [hotspotActive, queue]);

  return {
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    peerConnected,
    registerPeer,
    mode,
    setMode,
    settings,
    updateSettings,
    queue,
    activeItem,
    isTransferring,
    hotspotActive,
    showHotspotCard,
    switchToHotspot,
    enqueueFiles,
    clearCompleted,
    removeItem,
  };
}
