// Shared limits, used by both the browser and the API routes.

export const MB = 1024 * 1024;
export const GB = 1024 * MB;

/** Largest APK we accept. */
export const MAX_FILE_SIZE = 500 * MB;

/** Size of each multipart chunk uploaded straight to R2. */
export const PART_SIZE = 10 * MB;

/** Parallel part uploads from the browser. */
export const UPLOAD_CONCURRENCY = 4;

/**
 * Refuse new uploads once stored builds would pass this.
 * R2's free tier is 10 GB; staying under it keeps the bill at zero.
 */
export const STORAGE_CAP = 9 * GB;

export const EXPIRY_OPTIONS = [1, 3, 7, 14] as const;
export const DEFAULT_EXPIRY_DAYS = 7;

export const MAX_CHANGELOG_LENGTH = 2000;
export const MAX_ICON_DATA_URL_LENGTH = 200_000;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < GB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${(bytes / GB).toFixed(2)} GB`;
}

export function formatTimeLeft(expiresAt: string, now = Date.now()): string {
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "Expired";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return `${Math.max(1, Math.floor(ms / 60_000))} min left`;
  if (hours < 48) return `${hours} h left`;
  return `${Math.floor(hours / 24)} days left`;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.floor((now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} days ago`;
}
