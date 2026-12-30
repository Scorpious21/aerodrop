export type TransferMode = 'fast' | 'balanced' | 'original';

export type ConnectionPreference = 'auto' | 'lan' | 'hotspot';

export interface MediaRulesSettings {
  convertVideosToMp3: boolean;
  convertPhotosToJpg: boolean;
  quality: number; // 0.50 - 1.00
  connectionPreference: ConnectionPreference;
}

export const DEFAULT_MEDIA_RULES: MediaRulesSettings = {
  convertVideosToMp3: false,
  convertPhotosToJpg: false,
  quality: 0.86,
  connectionPreference: 'auto',
};

export interface ConversionRuleResult {
  targetMime: string;
  targetExt: string;
  ruleApplied: 'none' | 'video-to-mp3' | 'photo-to-jpg' | 'webp-optimize';
  label: string;
}

const SETTINGS_STORAGE_KEY = 'aerodrop_media_rules_v1';

export function loadMediaRules(): MediaRulesSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_MEDIA_RULES;
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_MEDIA_RULES;
    const parsed = JSON.parse(raw) as Partial<MediaRulesSettings>;
    return {
      convertVideosToMp3: Boolean(parsed.convertVideosToMp3),
      convertPhotosToJpg: Boolean(parsed.convertPhotosToJpg),
      quality:
        typeof parsed.quality === 'number' && parsed.quality >= 0.5 && parsed.quality <= 1
          ? parsed.quality
          : DEFAULT_MEDIA_RULES.quality,
      connectionPreference:
        parsed.connectionPreference === 'lan' ||
        parsed.connectionPreference === 'hotspot' ||
        parsed.connectionPreference === 'auto'
          ? parsed.connectionPreference
          : DEFAULT_MEDIA_RULES.connectionPreference,
    };
  } catch {
    return DEFAULT_MEDIA_RULES;
  }
}

export function saveMediaRules(settings: MediaRulesSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

/**
 * Guard ensuring a compressed/converted output is only kept when it is
 * strictly smaller than the original file.
 */
export function isSmallerWin(originalBytes: number, outputBytes: number): boolean {
  if (originalBytes <= 0 || outputBytes <= 0) return false;
  return outputBytes < originalBytes;
}

/**
 * Resolves the single-pass conversion rule for a given file and transfer mode.
 */
export function resolveConversionRule(
  file: { name: string; type: string },
  mode: TransferMode,
  settings: MediaRulesSettings
): ConversionRuleResult {
  const mime = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isVideo =
    mime.startsWith('video/') || ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v'].includes(ext);
  const isImage =
    mime.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'avif', 'tiff'].includes(ext);

  if (mode === 'original') {
    return {
      targetMime: file.type || 'application/octet-stream',
      targetExt: ext || 'bin',
      ruleApplied: 'none',
      label: 'Raw stream (0 re-encoding)',
    };
  }

  if (isVideo && settings.convertVideosToMp3) {
    return {
      targetMime: 'audio/mpeg',
      targetExt: 'mp3',
      ruleApplied: 'video-to-mp3',
      label: 'Video → MP3 audio',
    };
  }

  if (isImage && settings.convertPhotosToJpg) {
    return {
      targetMime: 'image/jpeg',
      targetExt: 'jpg',
      ruleApplied: 'photo-to-jpg',
      label: `Photo → JPG (${Math.round(settings.quality * 100)}%)`,
    };
  }

  if (isImage) {
    return {
      targetMime: 'image/webp',
      targetExt: 'webp',
      ruleApplied: 'webp-optimize',
      label:
        mode === 'fast'
          ? 'Smart WebP (fast downscale)'
          : `Perceptual WebP (${Math.round(settings.quality * 100)}%)`,
    };
  }

  return {
    targetMime: file.type || 'application/octet-stream',
    targetExt: ext || 'bin',
    ruleApplied: 'none',
    label: mode === 'fast' ? 'CRF 23–25 smart encode' : 'CRF 18–20 balanced',
  };
}

export function renameWithExtension(filename: string, newExt: string): string {
  const dotIdx = filename.lastIndexOf('.');
  const base = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
  return `${base}.${newExt.replace(/^\./, '')}`;
}
