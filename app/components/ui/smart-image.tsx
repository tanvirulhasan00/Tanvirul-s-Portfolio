import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { getImageFallbackUrl, normalizeImageUrl } from "~/lib/image-url";

export interface SmartImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src: string;
  onImageError?: () => void;
}

/**
 * Image component that automatically converts Google Drive / Dropbox / GitHub
 * sharing links into direct image URLs, omits Referer headers (avoiding Google
 * 403 blocks), and falls back to Google Drive's thumbnail proxy on error.
 */
export function SmartImage({
  src,
  alt = "",
  onError,
  onImageError,
  referrerPolicy = "no-referrer",
  ...rest
}: SmartImageProps) {
  const normalized = normalizeImageUrl(src);
  const [currentSrc, setCurrentSrc] = useState(normalized);
  const [usedFallback, setUsedFallback] = useState(false);

  useEffect(() => {
    setCurrentSrc(normalizeImageUrl(src));
    setUsedFallback(false);
  }, [src]);

  const handleError: React.ReactEventHandler<HTMLImageElement> = (e) => {
    if (!usedFallback) {
      const fallback = getImageFallbackUrl(src);
      if (fallback && fallback !== currentSrc) {
        setUsedFallback(true);
        setCurrentSrc(fallback);
        return;
      }
    }
    onImageError?.();
    onError?.(e);
  };

  if (!currentSrc) return null;

  return (
    <img
      {...rest}
      src={currentSrc}
      alt={alt}
      referrerPolicy={referrerPolicy}
      onError={handleError}
    />
  );
}
