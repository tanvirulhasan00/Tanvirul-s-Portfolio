import { useEffect, useId, useRef, useState } from "react";
import { Upload, Loader2, ExternalLink, AlertCircle, CheckCircle2 } from "lucide-react";
import { uploadToStorage, type UploadFolder } from "~/lib/storage";
import {
  extractGoogleDriveFileId,
  getImageFallbackUrl,
  normalizeImageUrl,
} from "~/lib/image-url";

interface FileUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: UploadFolder;
  accept?: string;
  acceptedTypes?: string[];
  maxSizeMB?: number;
  placeholder?: string;
  hint?: string;
  preview?: "image" | "file" | "none";
}

const inputCls =
  "min-w-0 flex-1 w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";

export function FileUploadField({
  label,
  value,
  onChange,
  folder,
  accept = "image/*",
  acceptedTypes = ["image/*"],
  maxSizeMB = 8,
  placeholder = "https://...",
  hint,
  preview = "image",
}: FileUploadFieldProps) {
  const id = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [convertedNote, setConvertedNote] = useState<string | null>(null);
  const [previewSrc, setPreviewSrc] = useState(() =>
    preview === "image" ? normalizeImageUrl(value) : value
  );
  const [usedFallback, setUsedFallback] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);

  useEffect(() => {
    setPreviewSrc(preview === "image" ? normalizeImageUrl(value) : value);
    setUsedFallback(false);
    setPreviewBroken(false);
  }, [value, preview]);

  const handleUrlChange = (raw: string) => {
    setError(null);
    if (preview === "image") {
      const normalized = normalizeImageUrl(raw);
      if (normalized && normalized !== raw.trim()) {
        setConvertedNote(
          extractGoogleDriveFileId(raw)
            ? "Google Drive sharing link converted to a direct image URL."
            : "Sharing link converted to a direct image URL."
        );
        onChange(normalized);
        return;
      }
    }
    setConvertedNote(null);
    onChange(raw);
  };

  const handlePreviewError = () => {
    if (!usedFallback) {
      const fallback = getImageFallbackUrl(value);
      if (fallback && fallback !== previewSrc) {
        setUsedFallback(true);
        setPreviewSrc(fallback);
        return;
      }
    }
    setPreviewBroken(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setConvertedNote(null);
    setUploading(true);
    setProgress(0);
    try {
      const url = await uploadToStorage({
        folder,
        file,
        maxSizeMB,
        acceptedTypes,
        onProgress: setProgress,
      });
      onChange(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      if (/bucket|billing|storage|unauthorized|cors|network/i.test(msg)) {
        setError(
          "Firebase Storage is unavailable on the free Spark plan unless enabled. Paste any direct HTTPS image URL or a public Google Drive link ('Anyone with the link') instead."
        );
      } else {
        setError(msg);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-ink/80">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="url"
          value={value}
          onChange={(e) => handleUrlChange(e.target.value)}
          placeholder={placeholder}
          className={inputCls}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="visually-hidden"
          aria-label={`Upload ${label}`}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="inline-flex min-h-11 sm:min-h-10 shrink-0 items-center gap-1.5 rounded-md border border-border bg-panel px-3.5 py-2 text-xs font-medium text-ink hover:bg-muted transition-colors disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              {progress}%
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload
            </>
          )}
        </button>
      </div>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      {convertedNote && (
        <p className="inline-flex items-center gap-1 text-[11px] text-pass">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{convertedNote}</span>
        </p>
      )}
      {error && <p className="text-xs text-signal">{error}</p>}
      {previewSrc && preview === "image" && (
        <div className="pt-1 space-y-1.5">
          {!previewBroken ? (
            <img
              src={previewSrc}
              alt={`${label} preview`}
              referrerPolicy="no-referrer"
              onError={handlePreviewError}
              className="h-24 w-40 rounded border border-border object-cover bg-paper"
            />
          ) : (
            <div className="flex items-start gap-2 rounded-md border border-signal/30 bg-signal/5 p-2.5 text-xs text-signal">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Could not load image preview. If using Google Drive, confirm sharing is set to{" "}
                <strong>Anyone with the link (Viewer)</strong> and the file is an image (JPG, PNG, WebP).
              </span>
            </div>
          )}
        </div>
      )}
      {value && preview === "file" && (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-pass hover:underline pt-1"
        >
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
          Open uploaded file
        </a>
      )}
    </div>
  );
}
