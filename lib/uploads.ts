import { del, put } from "@vercel/blob";
import { MAX_PHOTO_SIZE_BYTES, validatePhotoFileMeta } from "./validation";

export interface DetectedImageType {
  ext: "jpg" | "png" | "gif" | "webp";
  mime: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
}

/**
 * Verifies the actual file signature (magic bytes) rather than trusting the client extension.
 */
export function detectImageType(buffer: Buffer): DetectedImageType | null {
  if (buffer.length < 12) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // GIF: GIF87a or GIF89a
  const gifHeader = buffer.subarray(0, 6).toString("ascii");
  if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
    return { ext: "gif", mime: "image/gif" };
  }

  // WebP: RIFF....WEBP
  const riff = buffer.subarray(0, 4).toString("ascii");
  const webp = buffer.subarray(8, 12).toString("ascii");
  if (riff === "RIFF" && webp === "WEBP") {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}

/**
 * Strips path segments and unsafe characters from a user-supplied filename.
 */
export function sanitizeFilenameBase(originalName: string): string {
  const baseName = originalName.split(/[\\/]/).pop() ?? "";
  const withoutExt = baseName.replace(/\.[^.]+$/, "");
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 40);

  return cleaned || "photo";
}

export class UploadValidationError extends Error {}

/**
 * Validates, sanitizes, and uploads a profile photo to Vercel Blob.
 * Returns the public Blob URL stored in User.photoPath.
 */
export async function saveProfilePhoto(file: File): Promise<string> {
  const metaError = validatePhotoFileMeta({
    name: file.name,
    type: file.type,
    size: file.size,
  });

  if (metaError) {
    throw new UploadValidationError(metaError);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length <= 0 || buffer.length > MAX_PHOTO_SIZE_BYTES) {
    throw new UploadValidationError("Photo must be under 2MB.");
  }

  const detected = detectImageType(buffer);
  if (!detected) {
    throw new UploadValidationError(
      "File content is not a valid JPG, PNG, WebP, or GIF image.",
    );
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    throw new UploadValidationError(
      "Photo storage is not configured (BLOB_READ_WRITE_TOKEN missing).",
    );
  }

  const sanitizedBase = sanitizeFilenameBase(file.name);
  const pathname = `avatars/${Date.now()}-${sanitizedBase}.${detected.ext}`;

  const blob = await put(pathname, buffer, {
    access: "public",
    contentType: detected.mime,
    addRandomSuffix: true,
    token,
  });

  return blob.url;
}

/**
 * Deletes an uploaded blob safely (used to roll back if signup persistence fails).
 */
export async function deleteUploadedPhoto(
  photoUrl: string | null | undefined,
): Promise<void> {
  if (!photoUrl || !photoUrl.startsWith("https://")) return;

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return;

  try {
    await del(photoUrl, { token });
  } catch {
    // Ignore cleanup errors for transient or already-deleted blobs
  }
}

/**
 * Fetches a remote profile photo (Vercel Blob URL) into memory for PDF embedding.
 */
export async function fetchRemotePhotoBuffer(
  photoUrl: string | null | undefined,
): Promise<{ buffer: Uint8Array; contentType: string } | null> {
  if (!photoUrl) return null;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(photoUrl);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== "https:") {
    return null;
  }

  try {
    const response = await fetch(parsedUrl.toString(), {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return null;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length <= 0 || buffer.length > MAX_PHOTO_SIZE_BYTES) {
      return null;
    }

    const detected = detectImageType(buffer);
    if (!detected) {
      return null;
    }

    return {
      buffer: new Uint8Array(buffer),
      contentType: detected.mime,
    };
  } catch {
    return null;
  }
}
