import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { getFirebaseStorage } from "~/lib/firebase/client";

export type UploadFolder = "profile" | "resume" | "projects" | "blog" | "public";

export interface UploadOptions {
  folder: UploadFolder;
  file: File;
  maxSizeMB?: number;
  acceptedTypes?: string[];
  onProgress?: (percent: number) => void;
}

function sanitizeFilename(name: string): string {
  const parts = name.split(".");
  const ext = parts.length > 1 ? "." + parts.pop()!.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const base = parts
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${Date.now()}-${base || "file"}${ext}`;
}

export async function uploadToStorage({
  folder,
  file,
  maxSizeMB = 10,
  acceptedTypes,
  onProgress,
}: UploadOptions): Promise<string> {
  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`File exceeds the ${maxSizeMB} MB limit.`);
  }

  if (acceptedTypes && acceptedTypes.length > 0) {
    const allowed = acceptedTypes.some((type) => {
      if (type.endsWith("/*")) {
        return file.type.startsWith(type.slice(0, -1));
      }
      return file.type === type;
    });
    if (!allowed) {
      throw new Error(`Unsupported file type (${file.type || "unknown"}).`);
    }
  }

  const storage = getFirebaseStorage();
  const objectPath = `${folder}/${sanitizeFilename(file.name)}`;
  const storageRef = ref(storage, objectPath);

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || undefined,
      cacheControl: "public, max-age=31536000, immutable",
    });

    task.on(
      "state_changed",
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}
