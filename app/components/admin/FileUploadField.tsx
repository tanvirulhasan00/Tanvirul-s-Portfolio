import { useId, useRef, useState } from "react";
import { Upload, Loader2, ExternalLink } from "lucide-react";
import { uploadToStorage, type UploadFolder } from "~/lib/storage";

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
  "w-full rounded-md border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";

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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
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
          "Firebase Storage is unavailable on the free Spark plan unless enabled. Paste a direct HTTPS image or PDF URL (e.g. GitHub, OneDrive, or Google Drive) instead."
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
          onChange={(e) => onChange(e.target.value)}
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
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-white px-3 py-2 text-xs font-medium text-ink hover:bg-paper transition-colors disabled:opacity-60"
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
      {error && <p className="text-xs text-signal">{error}</p>}
      {value && preview === "image" && (
        <div className="pt-1">
          <img
            src={value}
            alt={`${label} preview`}
            className="h-20 w-32 rounded border border-border object-cover bg-paper"
          />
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
