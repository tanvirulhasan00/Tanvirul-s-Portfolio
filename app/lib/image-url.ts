const DRIVE_PATTERNS = [
  /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i,
  /drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i,
  /drive\.usercontent\.google\.com\/download\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i,
  /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/i,
];

export function extractGoogleDriveFileId(url?: string | null): string | null {
  if (!url) return null;
  for (const pattern of DRIVE_PATTERNS) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

/**
 * Converts Google Drive sharing links (/file/d/{id}/view, /open?id=, /uc?id=),
 * Dropbox share links (?dl=0), and GitHub blob URLs into direct-renderable image URLs.
 */
export function normalizeImageUrl(rawUrl?: string | null): string {
  const trimmed = rawUrl?.trim() || "";
  if (!trimmed) return "";

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return `https://lh3.googleusercontent.com/d/${driveId}`;
  }

  const ghBlob = trimmed.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i);
  if (ghBlob) {
    return `https://raw.githubusercontent.com/${ghBlob[1]}/${ghBlob[2]}/${ghBlob[3]}`;
  }

  if (/^https?:\/\/(?:www\.)?dropbox\.com\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      parsed.searchParams.delete("dl");
      parsed.searchParams.set("raw", "1");
      return parsed.toString();
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

/**
 * Returns a secondary direct image endpoint (Google Drive thumbnail proxy)
 * to use as a one-shot onError fallback if the primary URL fails.
 */
export function getImageFallbackUrl(rawUrl?: string | null): string | null {
  const driveId = extractGoogleDriveFileId(rawUrl);
  if (!driveId) return null;
  return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`;
}
