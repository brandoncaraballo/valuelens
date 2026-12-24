import { fileTypeFromBuffer } from "file-type";

import { ALLOWED_IMAGE_TYPES } from "./image-metadata";
export * from "./image-metadata";

export async function validateImageSignature(
  buffer: ArrayBuffer,
  declaredType: string,
): Promise<string | null> {
  const detected = await fileTypeFromBuffer(Buffer.from(buffer));
  if (!detected) return "Could not verify the image file signature.";
  if (!ALLOWED_IMAGE_TYPES.has(detected.mime))
    return "Detected image type is not allowed.";
  if (
    declaredType &&
    detected.mime !== declaredType &&
    !(declaredType === "image/heic" && detected.mime === "image/heif")
  ) {
    return "Declared MIME type does not match the file signature.";
  }
  return null;
}
