export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export function validateImageMetadata(input: {
  type: string;
  size: number;
  name: string;
}): string | null {
  if (input.size > MAX_IMAGE_BYTES) return "Image exceeds the 20MB limit.";
  if (!ALLOWED_IMAGE_TYPES.has(input.type))
    return "Unsupported image type. Use HEIC, JPEG, PNG, or WebP.";
  if (/[<>:"\\|?*]/.test(input.name))
    return "File name contains unsupported characters.";
  return null;
}
